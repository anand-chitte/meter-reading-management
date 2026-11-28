package com.metering.platform.upload;

import com.metering.platform.area.Area;
import com.metering.platform.area.AreaRepository;
import com.metering.platform.fieldreading.FieldReading;
import com.metering.platform.fieldreading.FieldReadingRepository;
import com.metering.platform.fieldreading.ActiveWorkPeriodService;
import com.metering.platform.zone.Zone;
import com.metering.platform.zone.ZoneRepository;
import lombok.RequiredArgsConstructor;
import org.apache.poi.EncryptedDocumentException;
import org.apache.poi.ss.usermodel.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Month;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;

@Service
@RequiredArgsConstructor
public class MonthlyUploadService {

    private static final List<String> REQUIRED_HEADERS = List.of(
            "billmonth",
            "billyear",
            "consumerNo",
            "consumerName",
            "zoneId",
            "meterSerialId",
            "previousReading",
            "previousDate",
            "currentReading",
            "meterreadingdate",
            "meterstatus",
            "meterstatustype",
            "remark",
            "acdivn",
            "areacode",
            "plotnumber",
            "metersize"
    );
    private static final List<DateTimeFormatter> DATE_FORMATS = List.of(
            DateTimeFormatter.ISO_LOCAL_DATE,
            DateTimeFormatter.ofPattern("M/d/uuuu"),
            DateTimeFormatter.ofPattern("d-MMM-uuuu", Locale.ENGLISH),
            DateTimeFormatter.ofPattern("d/M/uuuu")
    );

    private final AreaRepository areaRepository;
    private final ZoneRepository zoneRepository;
    private final MonthlyUploadRepository monthlyUploadRepository;
    private final MonthlyMeterDataRepository monthlyMeterDataRepository;
    private final FieldReadingRepository fieldReadingRepository;
    private final ActiveWorkPeriodService activeWorkPeriodService;

    @Transactional
    public List<MonthlyUploadResult> uploadFiles(List<MultipartFile> files, String uploadedBy) {
        if (files == null || files.isEmpty()) {
            throw badRequest("At least one Excel file is required");
        }

        List<ParsedWorkbook> parsedWorkbooks = files.stream()
                .map(this::parseWorkbook)
                .toList();
        validateNoDuplicatePeriods(parsedWorkbooks);

        for (ParsedWorkbook parsed : parsedWorkbooks) {
            if (monthlyUploadRepository.existsByArea_IdAndYearAndMonth(
                    parsed.area().getId(), parsed.year(), parsed.month())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "An upload already exists for area " + parsed.area().getAreaCode()
                                + ", " + parsed.year() + "-" + parsed.month()
                );
            }
        }

        List<MonthlyUploadResult> results = new ArrayList<>();
        for (ParsedWorkbook parsed : parsedWorkbooks) {
            Map<String, Zone> zonesByCode = new HashMap<>();
            for (Zone zone : zoneRepository.findAllByArea_Id(parsed.area().getId())) {
                zonesByCode.put(zone.getZoneCode(), zone);
            }
            for (ParsedRow row : parsed.rows()) {
                if (!zonesByCode.containsKey(row.zoneCode())) {
                    throw badRequest("Unknown zone '" + row.zoneCode() + "' for area "
                            + parsed.area().getAreaCode() + " at row " + row.rowNumber());
                }
            }

            MonthlyUpload upload = MonthlyUpload.builder()
                    .area(parsed.area())
                    .year(parsed.year())
                    .month(parsed.month())
                    .fileName(parsed.fileName())
                    .uploadedBy(uploadedBy)
                    .build();
            MonthlyUpload savedUpload = monthlyUploadRepository.save(upload);

            List<MonthlyMeterData> meterData = parsed.rows().stream()
                    .map(row -> row.toEntity(savedUpload, zonesByCode.get(row.zoneCode())))
                    .toList();
            monthlyMeterDataRepository.saveAll(meterData);
            results.add(new MonthlyUploadResult(
                    savedUpload.getId(),
                    parsed.area().getId(),
                    parsed.year(),
                    parsed.month(),
                    parsed.fileName(),
                    meterData.size()
            ));
        }
        return results;
    }

    @Transactional(readOnly = true)
    public List<MonthlyUploadSummary> getUploadSummaries() {
        return monthlyUploadRepository.findAllSummaries();
    }

    @Transactional(readOnly = true)
    public MonthlyMeterDataPage getMeterData(Long uploadId, int page, int size) {
        if (!monthlyUploadRepository.existsById(uploadId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Monthly upload not found: " + uploadId);
        }
        if (page < 0 || size < 1) {
            throw badRequest("Page must be non-negative and size must be positive");
        }

        Page<MonthlyMeterData> dataPage = monthlyMeterDataRepository
                .findAllByMonthlyUpload_IdOrderByIdAsc(uploadId, PageRequest.of(page, Math.min(size, 100)));
        return new MonthlyMeterDataPage(
                dataPage.getContent().stream().map(MonthlyMeterDataDto::from).toList(),
                dataPage.getNumber(),
                dataPage.getSize(),
                dataPage.getTotalElements(),
                dataPage.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public List<MonthlyDuplicateGroup> getDuplicateGroups(Long uploadId) {
        if (!monthlyUploadRepository.existsById(uploadId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Monthly upload not found: " + uploadId);
        }
        return duplicateGroups(monthlyMeterDataRepository.findDuplicateRowsByUploadId(uploadId));
    }

    @Transactional
    public MonthlyDuplicateGroup selectDuplicateRow(Long uploadId, DuplicateSelectionRequest request) {
        MonthlyUpload upload = monthlyUploadRepository.findByIdForUpdate(uploadId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Monthly upload not found: " + uploadId
                ));
        if (!"UPLOADED".equals(upload.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Duplicate choices cannot be changed for this upload");
        }
        if (request == null || request.consumerNo() == null || request.selectedRowId() == null) {
            throw badRequest("Consumer number and selected row ID are required");
        }

        List<MonthlyMeterData> rows = monthlyMeterDataRepository
                .findAllByMonthlyUpload_IdAndConsumerNoOrderByIdAsc(uploadId, request.consumerNo());
        if (rows.size() < 2) {
            throw badRequest("The consumer does not have duplicate rows in this upload");
        }
        MonthlyMeterData selectedRow = rows.stream()
                .filter(row -> row.getId().equals(request.selectedRowId()))
                .findFirst()
                .orElseThrow(() -> badRequest("The selected row does not belong to this duplicate group"));

        rows.forEach(row -> row.setSelectedForFieldWork(row == selectedRow));
        monthlyMeterDataRepository.saveAll(rows);
        return new MonthlyDuplicateGroup(
                request.consumerNo(),
                rows.stream().map(MonthlyMeterDataDto::from).toList()
        );
    }

    @Transactional(readOnly = true)
    public MonthlyFinalizePreview getFinalizationPreview(Long uploadId) {
        MonthlyUpload upload = monthlyUploadRepository.findById(uploadId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Monthly upload not found: " + uploadId
                ));
        return finalizationPreview(upload, monthlyMeterDataRepository.findAllByMonthlyUpload_IdOrderByIdAsc(uploadId));
    }

    @Transactional
    public MonthlyFinalizationResult finalizeUpload(Long uploadId) {
        MonthlyUpload upload = monthlyUploadRepository.findByIdForUpdate(uploadId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Monthly upload not found: " + uploadId
                ));
        if (!"UPLOADED".equals(upload.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This monthly upload is not awaiting finalization");
        }

        List<MonthlyMeterData> rows = monthlyMeterDataRepository.findAllByMonthlyUpload_IdOrderByIdAsc(uploadId);
        UploadAnalysis analysis = analyzeUpload(rows);
        if (analysis.unresolvedDuplicateGroups() > 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Resolve every duplicate consumer before finalizing this upload"
            );
        }
        if (analysis.rowsWithoutZone() > 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Every selected meter-data row must have a zone before finalization"
            );
        }
        if (analysis.includedRows().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "There are no selected meter-data rows to finalize");
        }

        YearMonth workPeriod = YearMonth.of(upload.getYear(), upload.getMonth()).plusMonths(1);
        List<FieldReading> fieldReadings = analysis.includedRows().stream()
                .map(row -> FieldReading.builder()
                        .monthlyMeterData(row)
                        .zone(row.getZone())
                        .build())
                .toList();
        fieldReadingRepository.saveAll(fieldReadings);
        upload.setStatus("FINAL");
        activeWorkPeriodService.activate(workPeriod, upload.getId());

        return new MonthlyFinalizationResult(
                upload.getId(),
                upload.getStatus(),
                workPeriod.getYear(),
                workPeriod.getMonthValue(),
                fieldReadings.size(),
                analysis.includedZones()
        );
    }

    private MonthlyFinalizePreview finalizationPreview(MonthlyUpload upload, List<MonthlyMeterData> rows) {
        UploadAnalysis analysis = analyzeUpload(rows);
        YearMonth workPeriod = YearMonth.of(upload.getYear(), upload.getMonth()).plusMonths(1);
        return new MonthlyFinalizePreview(
                upload.getId(),
                upload.getStatus(),
                upload.getArea().getDivision().getDivisionCode(),
                upload.getArea().getAreaCode(),
                upload.getYear(),
                upload.getMonth(),
                workPeriod.getYear(),
                workPeriod.getMonthValue(),
                rows.size(),
                analysis.includedRows().size(),
                analysis.ignoredDuplicateRows(),
                analysis.unresolvedDuplicateGroups(),
                analysis.rowsWithoutZone(),
                "UPLOADED".equals(upload.getStatus())
                        && analysis.unresolvedDuplicateGroups() == 0
                        && analysis.rowsWithoutZone() == 0
                        && !analysis.includedRows().isEmpty(),
                analysis.includedZones()
        );
    }

    private UploadAnalysis analyzeUpload(List<MonthlyMeterData> rows) {
        Map<String, List<MonthlyMeterData>> rowsByConsumer = new LinkedHashMap<>();
        for (MonthlyMeterData row : rows) {
            rowsByConsumer.computeIfAbsent(row.getConsumerNo(), ignored -> new ArrayList<>()).add(row);
        }

        List<MonthlyMeterData> includedRows = new ArrayList<>();
        long ignoredDuplicateRows = 0;
        long unresolvedDuplicateGroups = 0;
        for (List<MonthlyMeterData> consumerRows : rowsByConsumer.values()) {
            if (consumerRows.size() == 1) {
                includedRows.add(consumerRows.get(0));
                continue;
            }
            List<MonthlyMeterData> selectedRows = consumerRows.stream()
                    .filter(row -> Boolean.TRUE.equals(row.getSelectedForFieldWork()))
                    .toList();
            if (selectedRows.size() != 1) {
                unresolvedDuplicateGroups++;
                continue;
            }
            includedRows.add(selectedRows.get(0));
            ignoredDuplicateRows += consumerRows.size() - 1L;
        }

        Map<Long, MonthlyFinalizePreview.ZoneWorkSummary> zones = new TreeMap<>();
        long rowsWithoutZone = 0;
        for (MonthlyMeterData row : includedRows) {
            Zone zone = row.getZone();
            if (zone == null) {
                rowsWithoutZone++;
                continue;
            }
            zones.compute(zone.getId(), (zoneId, current) -> current == null
                    ? new MonthlyFinalizePreview.ZoneWorkSummary(zoneId, zone.getZoneCode(), 1)
                    : new MonthlyFinalizePreview.ZoneWorkSummary(
                            current.zoneId(),
                            current.zoneCode(),
                            current.consumerCount() + 1
                    ));
        }
        return new UploadAnalysis(
                includedRows,
                ignoredDuplicateRows,
                unresolvedDuplicateGroups,
                rowsWithoutZone,
                List.copyOf(zones.values())
        );
    }

    private List<MonthlyDuplicateGroup> duplicateGroups(List<MonthlyMeterData> rows) {
        Map<String, List<MonthlyMeterDataDto>> groupedRows = new LinkedHashMap<>();
        for (MonthlyMeterData row : rows) {
            groupedRows.computeIfAbsent(row.getConsumerNo(), ignored -> new ArrayList<>())
                    .add(MonthlyMeterDataDto.from(row));
        }
        return groupedRows.entrySet().stream()
                .map(entry -> new MonthlyDuplicateGroup(entry.getKey(), List.copyOf(entry.getValue())))
                .toList();
    }

    private ParsedWorkbook parseWorkbook(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw badRequest("Excel files must not be empty");
        }

        try (InputStream inputStream = file.getInputStream();
             Workbook workbook = WorkbookFactory.create(inputStream)) {
            if (workbook.getNumberOfSheets() == 0) {
                throw badRequest("The Excel file has no worksheets: " + file.getOriginalFilename());
            }
            Sheet sheet = workbook.getSheetAt(0);
            Row headerRow = sheet.getRow(sheet.getFirstRowNum());
            if (headerRow == null) {
                throw badRequest("The Excel file has no header row: " + file.getOriginalFilename());
            }

            FormulaEvaluator evaluator = workbook.getCreationHelper().createFormulaEvaluator();
            DataFormatter formatter = new DataFormatter(Locale.ROOT);
            Map<String, Integer> headers = readHeaders(headerRow, formatter, evaluator);
            validateHeaders(headers, file.getOriginalFilename());

            List<ParsedRow> rows = new ArrayList<>();
            WorkbookMetadata metadata = null;
            for (int rowIndex = headerRow.getRowNum() + 1; rowIndex <= sheet.getLastRowNum(); rowIndex++) {
                Row row = sheet.getRow(rowIndex);
                if (isBlank(row, formatter, evaluator)) {
                    continue;
                }
                WorkbookMetadata rowMetadata = readMetadata(row, headers, formatter, evaluator, rowIndex + 1);
                if (metadata == null) {
                    metadata = rowMetadata;
                } else if (!metadata.equals(rowMetadata)) {
                    throw badRequest("Area and billing period must be consistent in " + file.getOriginalFilename()
                            + " (row " + (rowIndex + 1) + ")");
                }
                rows.add(readMeterData(row, headers, formatter, evaluator, rowIndex + 1));
            }

            if (metadata == null || rows.isEmpty()) {
                throw badRequest("The Excel file contains no meter data: " + file.getOriginalFilename());
            }

            WorkbookMetadata workbookMetadata = metadata;
            Area area = areaRepository.findByDivision_DivisionCodeAndAreaCode(
                            workbookMetadata.divisionCode(), workbookMetadata.areaCode())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "Area " + workbookMetadata.areaCode() + " in division "
                                    + workbookMetadata.divisionCode()
                                    + " was not found"
                    ));
            return new ParsedWorkbook(
                    area,
                    workbookMetadata.year(),
                    workbookMetadata.month(),
                    file.getOriginalFilename(),
                    rows
            );
        } catch (IOException | EncryptedDocumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Could not read Excel file: " + file.getOriginalFilename(),
                    exception
            );
        }
    }

    private Map<String, Integer> readHeaders(Row row, DataFormatter formatter, FormulaEvaluator evaluator) {
        Map<String, Integer> headers = new HashMap<>();
        for (Cell cell : row) {
            String header = normalize(formatter.formatCellValue(cell, evaluator));
            if (!header.isEmpty()) {
                headers.put(header, cell.getColumnIndex());
            }
        }
        return headers;
    }

    private void validateHeaders(Map<String, Integer> headers, String fileName) {
        List<String> missing = REQUIRED_HEADERS.stream()
                .filter(header -> !headers.containsKey(normalize(header)))
                .toList();
        if (!missing.isEmpty()) {
            throw badRequest("Excel file is missing required columns " + missing + ": " + fileName);
        }
    }

    private WorkbookMetadata readMetadata(
            Row row,
            Map<String, Integer> headers,
            DataFormatter formatter,
            FormulaEvaluator evaluator,
            int rowNumber
    ) {
        try {
            String monthValue = requiredMetadataText(row, headers, "billmonth", formatter, evaluator);
            String yearValue = requiredMetadataText(row, headers, "billyear", formatter, evaluator);
            String divisionCode = requiredMetadataText(row, headers, "acdivn", formatter, evaluator);
            String areaCode = requiredMetadataText(row, headers, "areacode", formatter, evaluator);
            int year = new BigDecimal(yearValue.replace(",", "")).intValueExact();
            int month = parseMonth(monthValue);
            if (month < 1 || month > 12) {
                throw new NumberFormatException("month must be from 1 through 12");
            }
            return new WorkbookMetadata(divisionCode, areaCode, year, month);
        } catch (IllegalArgumentException | ArithmeticException exception) {
            throw badRequest("Invalid billing month, year, division, or area at row " + rowNumber + ": "
                    + exception.getMessage());
        }
    }

    private ParsedRow readMeterData(
            Row row,
            Map<String, Integer> headers,
            DataFormatter formatter,
            FormulaEvaluator evaluator,
            int rowNumber
    ) {
        String consumerNo = requiredText(row, headers, "consumerNo", formatter, evaluator);
        String consumerName = requiredText(row, headers, "consumerName", formatter, evaluator);
        return new ParsedRow(
                rowNumber,
                consumerNo,
                consumerName,
                requiredText(row, headers, "zoneId", formatter, evaluator),
                text(row, headers, "plotnumber", formatter, evaluator),
                text(row, headers, "meterSerialId", formatter, evaluator),
                decimal(row, headers, "previousReading", formatter, evaluator, rowNumber),
                date(row, headers, "previousDate", evaluator, rowNumber),
                decimal(row, headers, "currentReading", formatter, evaluator, rowNumber),
                date(row, headers, "meterreadingdate", evaluator, rowNumber),
                plainNumericText(row, headers, "metersize", formatter, evaluator),
                text(row, headers, "meterstatus", formatter, evaluator),
                text(row, headers, "meterstatustype", formatter, evaluator),
                text(row, headers, "remark", formatter, evaluator)
        );
    }

    private String requiredText(
            Row row,
            Map<String, Integer> headers,
            String header,
            DataFormatter formatter,
            FormulaEvaluator evaluator
    ) {
        String value = text(row, headers, header, formatter, evaluator);
        if (value.isEmpty()) {
            throw badRequest("Required value '" + header + "' is missing at row " + (row.getRowNum() + 1));
        }
        return value;
    }

    private String requiredMetadataText(
            Row row,
            Map<String, Integer> headers,
            String header,
            DataFormatter formatter,
            FormulaEvaluator evaluator
    ) {
        Integer column = headers.get(normalize(header));
        Cell cell = row.getCell(column);
        if (cell != null) {
            var value = evaluator.evaluate(cell);
            if (value != null && value.getCellType() == CellType.NUMERIC) {
                return BigDecimal.valueOf(value.getNumberValue()).stripTrailingZeros().toPlainString();
            }
        }
        return requiredText(row, headers, header, formatter, evaluator);
    }

    private String plainNumericText(
            Row row,
            Map<String, Integer> headers,
            String header,
            DataFormatter formatter,
            FormulaEvaluator evaluator
    ) {
        Integer column = headers.get(normalize(header));
        Cell cell = row.getCell(column);
        if (cell != null) {
            var value = evaluator.evaluate(cell);
            if (value != null && value.getCellType() == CellType.NUMERIC) {
                return BigDecimal.valueOf(value.getNumberValue()).stripTrailingZeros().toPlainString();
            }
        }
        return text(row, headers, header, formatter, evaluator);
    }

    private String text(
            Row row,
            Map<String, Integer> headers,
            String header,
            DataFormatter formatter,
            FormulaEvaluator evaluator
    ) {
        Integer column = headers.get(normalize(header));
        if (column == null) {
            return "";
        }
        Cell cell = row.getCell(column);
        return cell == null ? "" : formatter.formatCellValue(cell, evaluator).trim();
    }

    private BigDecimal decimal(
            Row row,
            Map<String, Integer> headers,
            String header,
            DataFormatter formatter,
            FormulaEvaluator evaluator,
            int rowNumber
    ) {
        Integer column = headers.get(normalize(header));
        Cell cell = row.getCell(column);
        if (cell != null) {
            var evaluated = evaluator.evaluate(cell);
            if (evaluated != null && evaluated.getCellType() == CellType.NUMERIC) {
                return BigDecimal.valueOf(evaluated.getNumberValue());
            }
        }
        String value = text(row, headers, header, formatter, evaluator);
        if (value.isEmpty()) {
            return null;
        }
        try {
            return new BigDecimal(value.replace(",", ""));
        } catch (NumberFormatException exception) {
            throw badRequest("Invalid numeric value for '" + header + "' at row " + rowNumber + ": " + value);
        }
    }

    private LocalDate date(
            Row row,
            Map<String, Integer> headers,
            String header,
            FormulaEvaluator evaluator,
            int rowNumber
    ) {
        Integer column = headers.get(normalize(header));
        Cell cell = row.getCell(column);
        if (cell == null || cell.getCellType() == CellType.BLANK) {
            return null;
        }

        var value = evaluator.evaluate(cell);
        if (value == null || value.getCellType() == CellType.BLANK) {
            return null;
        }
        if (value.getCellType() == CellType.NUMERIC && DateUtil.isValidExcelDate(value.getNumberValue())) {
            return DateUtil.getLocalDateTime(value.getNumberValue()).toLocalDate();
        }

        String text = value.getCellType() == CellType.STRING ? value.getStringValue().trim() : "";
        for (DateTimeFormatter format : DATE_FORMATS) {
            try {
                return LocalDate.parse(text, format);
            } catch (DateTimeParseException ignored) {
                // Try the next supported date format.
            }
        }
        throw badRequest("Invalid date for '" + header + "' at row " + rowNumber + ": " + text);
    }

    private int parseMonth(String value) {
        try {
            return new BigDecimal(value.replace(",", "")).intValueExact();
        } catch (NumberFormatException | ArithmeticException ignored) {
            // Month names are used in the uploaded workbook.
        }
        String monthName = value.trim().toUpperCase(Locale.ROOT);
        try {
            return Month.valueOf(monthName).getValue();
        } catch (IllegalArgumentException ignored) {
            try {
                return Month.valueOf(monthName.substring(0, 3)).getValue();
            } catch (IllegalArgumentException | StringIndexOutOfBoundsException exception) {
                throw new IllegalArgumentException("unsupported month: " + value, exception);
            }
        }
    }

    private boolean isBlank(Row row, DataFormatter formatter, FormulaEvaluator evaluator) {
        if (row == null) {
            return true;
        }
        for (Cell cell : row) {
            if (!formatter.formatCellValue(cell, evaluator).isBlank()) {
                return false;
            }
        }
        return true;
    }

    private void validateNoDuplicatePeriods(List<ParsedWorkbook> parsedWorkbooks) {
        for (int i = 0; i < parsedWorkbooks.size(); i++) {
            ParsedWorkbook first = parsedWorkbooks.get(i);
            for (int j = i + 1; j < parsedWorkbooks.size(); j++) {
                ParsedWorkbook second = parsedWorkbooks.get(j);
                if (Objects.equals(first.area().getId(), second.area().getId())
                        && first.year().equals(second.year())
                        && first.month().equals(second.month())) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Only one Excel file per area and billing month is allowed in a request"
                    );
                }
            }
        }
    }

    private String normalize(String value) {
        return value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private record WorkbookMetadata(String divisionCode, String areaCode, int year, int month) {
    }

    private record UploadAnalysis(
            List<MonthlyMeterData> includedRows,
            long ignoredDuplicateRows,
            long unresolvedDuplicateGroups,
            long rowsWithoutZone,
            List<MonthlyFinalizePreview.ZoneWorkSummary> includedZones
    ) {
    }

    private record ParsedWorkbook(
            Area area,
            Integer year,
            Integer month,
            String fileName,
            List<ParsedRow> rows
    ) {
    }

    private record ParsedRow(
            int rowNumber,
            String consumerNo,
            String consumerName,
            String zoneCode,
            String plotNo,
            String meterSerial,
            BigDecimal previousReading,
            LocalDate previousDate,
            BigDecimal excelCurrentReading,
            LocalDate excelReadingDate,
            String meterSize,
            String meterStatus,
            String meterStatusType,
            String remark
    ) {
        private MonthlyMeterData toEntity(MonthlyUpload upload, Zone zone) {
            return MonthlyMeterData.builder()
                    .monthlyUpload(upload)
                    .consumerNo(consumerNo)
                    .consumerName(consumerName)
                    .zone(zone)
                    .plotNo(emptyToNull(plotNo))
                    .meterSerial(emptyToNull(meterSerial))
                    .previousReading(previousReading)
                    .previousDate(previousDate)
                    .excelCurrentReading(excelCurrentReading)
                    .excelReadingDate(excelReadingDate)
                    .meterSize(emptyToNull(meterSize))
                    .meterStatus(emptyToNull(meterStatus))
                    .meterStatusType(emptyToNull(meterStatusType))
                    .remark(emptyToNull(remark))
                    .build();
        }

        private String emptyToNull(String value) {
            return value.isEmpty() ? null : value;
        }
    }
}
