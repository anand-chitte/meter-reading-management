package com.metering.platform.upload;

import com.metering.platform.area.Area;
import com.metering.platform.area.AreaRepository;
import com.metering.platform.division.Division;
import com.metering.platform.fieldreading.FieldReading;
import com.metering.platform.fieldreading.FieldReadingRepository;
import com.metering.platform.fieldreading.FieldReadingStatus;
import com.metering.platform.fieldreading.ActiveWorkPeriodService;
import com.metering.platform.zone.Zone;
import com.metering.platform.zone.ZoneRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MonthlyUploadServiceTest {

    @Mock
    private AreaRepository areaRepository;

    @Mock
    private ZoneRepository zoneRepository;

    @Mock
    private MonthlyUploadRepository monthlyUploadRepository;

    @Mock
    private MonthlyMeterDataRepository monthlyMeterDataRepository;

    @Mock
    private FieldReadingRepository fieldReadingRepository;

    @Mock
    private ActiveWorkPeriodService activeWorkPeriodService;

    private MonthlyUploadService monthlyUploadService;

    @BeforeEach
    void setUp() {
        monthlyUploadService = new MonthlyUploadService(
                areaRepository,
                zoneRepository,
                monthlyUploadRepository,
                monthlyMeterDataRepository,
                fieldReadingRepository,
                activeWorkPeriodService
        );
    }

    @Test
    void uploadsWorkbookUsingItsAreaPeriodAndMeterRows() throws IOException {
        Area area = new Area();
        area.setId(12L);
        when(zoneRepository.findAllByArea_Id(12L)).thenReturn(List.of(zone(area, "Z001")));
        when(areaRepository.findByDivision_DivisionCodeAndAreaCode("DV047", "1229"))
                .thenReturn(Optional.of(area));
        when(monthlyUploadRepository.save(any(MonthlyUpload.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        AtomicReference<Iterable<MonthlyMeterData>> savedRows = new AtomicReference<>();
        doAnswer(invocation -> {
            Iterable<MonthlyMeterData> rows = invocation.getArgument(0);
            savedRows.set(rows);
            return rows;
        }).when(monthlyMeterDataRepository).saveAll(any());

        List<MonthlyUploadResult> results = monthlyUploadService.uploadFiles(
                List.of(sampleWorkbook()),
                "test-user"
        );

        assertEquals(1, results.size());
        assertEquals(2026, results.get(0).year());
        assertEquals(8, results.get(0).month());
        assertEquals(12L, results.get(0).areaId());
        assertEquals("1229-1.xlsx", results.get(0).fileName());

        ArgumentCaptor<MonthlyUpload> uploadCaptor = ArgumentCaptor.forClass(MonthlyUpload.class);
        verify(monthlyUploadRepository).save(uploadCaptor.capture());
        MonthlyUpload upload = uploadCaptor.getValue();
        assertEquals("test-user", upload.getUploadedBy());
        assertEquals("UPLOADED", upload.getStatus());
        assertEquals(area, upload.getArea());

        MonthlyMeterData firstRow = toList(savedRows.get()).get(0);
        assertEquals(upload, firstRow.getMonthlyUpload());
        assertEquals("1CKN", firstRow.getConsumerNo());
        assertEquals("Consumer One", firstRow.getConsumerName());
        assertEquals("Z001", firstRow.getZone().getZoneCode());
        assertEquals("A-1", firstRow.getPlotNo());
        assertEquals("1CKN ~ 1500225", firstRow.getMeterSerial());
        assertEquals(0, new BigDecimal("607554").compareTo(firstRow.getPreviousReading()));
        assertEquals(0, new BigDecimal("619619").compareTo(firstRow.getExcelCurrentReading()));
        assertNotNull(firstRow.getPreviousDate());
        assertNotNull(firstRow.getExcelReadingDate());
        assertEquals("150", firstRow.getMeterSize());
        assertEquals("None", firstRow.getMeterStatus());
        assertEquals("Working", firstRow.getMeterStatusType());
    }

    @Test
    void uploadsMultipleWorkbooksInOneRequest() throws IOException {
        Area area = new Area();
        area.setId(12L);
        when(zoneRepository.findAllByArea_Id(12L)).thenReturn(List.of(zone(area, "Z001")));
        when(areaRepository.findByDivision_DivisionCodeAndAreaCode("DV047", "1229"))
                .thenReturn(Optional.of(area));
        Area secondArea = new Area();
        secondArea.setId(13L);
        when(zoneRepository.findAllByArea_Id(13L)).thenReturn(List.of(zone(secondArea, "Z001")));
        when(areaRepository.findByDivision_DivisionCodeAndAreaCode("DV047", "1230"))
                .thenReturn(Optional.of(secondArea));
        when(monthlyUploadRepository.save(any(MonthlyUpload.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        List<MonthlyUploadResult> results = monthlyUploadService.uploadFiles(
                List.of(sampleWorkbook(), workbook("September", 2026, "1230", "second.xlsx")),
                "test-user"
        );

        assertEquals(2, results.size());
        verify(monthlyUploadRepository, times(2)).save(any(MonthlyUpload.class));
        verify(monthlyMeterDataRepository, times(2)).saveAll(any());
    }

    @Test
    void rejectsInvalidWorkbookWithoutPersistingAnything() {
        MockMultipartFile invalidFile = new MockMultipartFile(
                "files",
                "invalid.xlsx",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "not an excel workbook".getBytes()
        );

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> monthlyUploadService.uploadFiles(List.of(invalidFile), "test-user")
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verify(monthlyUploadRepository, never()).save(any());
        verify(monthlyMeterDataRepository, never()).saveAll(any());
    }

    @Test
    void rejectsRowsWithoutConsumerName() throws IOException {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> monthlyUploadService.uploadFiles(
                        List.of(workbook("August", 2026, "1229", "1229-1.xlsx", false)),
                        "test-user"
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verify(monthlyUploadRepository, never()).save(any());
        verify(monthlyMeterDataRepository, never()).saveAll(any());
    }

    @Test
    void rejectsZoneThatDoesNotBelongToWorkbookArea() throws IOException {
        Area area = new Area();
        area.setId(12L);
        when(areaRepository.findByDivision_DivisionCodeAndAreaCode("DV047", "1229"))
                .thenReturn(Optional.of(area));
        when(zoneRepository.findAllByArea_Id(12L)).thenReturn(List.of(zone(area, "Z002")));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> monthlyUploadService.uploadFiles(List.of(sampleWorkbook()), "test-user")
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verify(monthlyUploadRepository, never()).save(any());
        verify(monthlyMeterDataRepository, never()).saveAll(any());
    }

    @Test
    void selectsExactlyOneRowForDuplicateConsumer() {
        MonthlyUpload upload = new MonthlyUpload();
        upload.setId(3L);
        upload.setStatus("UPLOADED");
        MonthlyMeterData first = meterData(10L, "consumer-1");
        MonthlyMeterData second = meterData(11L, "consumer-1");
        when(monthlyUploadRepository.findByIdForUpdate(3L)).thenReturn(Optional.of(upload));
        when(monthlyMeterDataRepository.findAllByMonthlyUpload_IdAndConsumerNoOrderByIdAsc(3L, "consumer-1"))
                .thenReturn(List.of(first, second));

        MonthlyDuplicateGroup result = monthlyUploadService.selectDuplicateRow(
                3L,
                new DuplicateSelectionRequest("consumer-1", 11L)
        );

        assertEquals("consumer-1", result.consumerNo());
        assertEquals(Boolean.FALSE, first.getSelectedForFieldWork());
        assertEquals(Boolean.TRUE, second.getSelectedForFieldWork());
        verify(monthlyMeterDataRepository).saveAll(List.of(first, second));
    }

    @Test
    void rejectsDuplicateSelectionForFinalizedUpload() {
        MonthlyUpload upload = new MonthlyUpload();
        upload.setStatus("FINAL");
        when(monthlyUploadRepository.findByIdForUpdate(3L)).thenReturn(Optional.of(upload));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> monthlyUploadService.selectDuplicateRow(
                        3L,
                        new DuplicateSelectionRequest("consumer-1", 11L)
                )
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(monthlyMeterDataRepository, never()).saveAll(any());
    }

    @Test
    void previewIncludesOnlyResolvedRowsAndComputesFollowingWorkMonth() {
        Area area = new Area();
        area.setAreaCode("A01");
        Division division = new Division();
        division.setDivisionCode("DV047");
        area.setDivision(division);
        MonthlyUpload upload = MonthlyUpload.builder()
                .id(3L)
                .area(area)
                .year(2026)
                .month(12)
                .status("UPLOADED")
                .build();
        Zone zone1 = zone(area, "Z001");
        zone1.setId(1L);
        Zone zone2 = zone(area, "Z002");
        zone2.setId(2L);
        MonthlyMeterData duplicateKept = meterData(10L, "consumer-1");
        duplicateKept.setZone(zone1);
        duplicateKept.setSelectedForFieldWork(true);
        MonthlyMeterData duplicateIgnored = meterData(11L, "consumer-1");
        duplicateIgnored.setZone(zone2);
        duplicateIgnored.setSelectedForFieldWork(false);
        MonthlyMeterData single = meterData(12L, "consumer-2");
        single.setZone(zone2);
        when(monthlyUploadRepository.findById(3L)).thenReturn(Optional.of(upload));
        when(monthlyMeterDataRepository.findAllByMonthlyUpload_IdOrderByIdAsc(3L))
                .thenReturn(List.of(duplicateKept, duplicateIgnored, single));

        MonthlyFinalizePreview preview = monthlyUploadService.getFinalizationPreview(3L);

        assertEquals(2027, preview.workYear());
        assertEquals(1, preview.workMonth());
        assertEquals(3, preview.totalRows());
        assertEquals(2, preview.includedRows());
        assertEquals(1, preview.ignoredDuplicateRows());
        assertEquals(0, preview.unresolvedDuplicateGroups());
        assertTrue(preview.canFinalize());
        assertEquals(List.of("Z001", "Z002"),
                preview.includedZones().stream().map(MonthlyFinalizePreview.ZoneWorkSummary::zoneCode).toList());
    }

    @Test
    void finalizesUploadAndCreatesOneFieldReadingForEachSelectedConsumer() {
        Area area = new Area();
        Division division = new Division();
        division.setDivisionCode("DV047");
        area.setDivision(division);
        MonthlyUpload upload = MonthlyUpload.builder()
                .id(3L)
                .area(area)
                .year(2026)
                .month(12)
                .status("UPLOADED")
                .build();
        Zone zone1 = zone(area, "Z001");
        zone1.setId(1L);
        Zone zone2 = zone(area, "Z002");
        zone2.setId(2L);
        MonthlyMeterData duplicateKept = meterData(10L, "consumer-1");
        duplicateKept.setZone(zone1);
        duplicateKept.setSelectedForFieldWork(true);
        MonthlyMeterData duplicateIgnored = meterData(11L, "consumer-1");
        duplicateIgnored.setZone(zone2);
        duplicateIgnored.setSelectedForFieldWork(false);
        MonthlyMeterData single = meterData(12L, "consumer-2");
        single.setZone(zone2);
        when(monthlyUploadRepository.findByIdForUpdate(3L)).thenReturn(Optional.of(upload));
        when(monthlyMeterDataRepository.findAllByMonthlyUpload_IdOrderByIdAsc(3L))
                .thenReturn(List.of(duplicateKept, duplicateIgnored, single));
        AtomicReference<Iterable<FieldReading>> savedReadings = new AtomicReference<>();
        doAnswer(invocation -> {
            Iterable<FieldReading> readings = invocation.getArgument(0);
            savedReadings.set(readings);
            return readings;
        }).when(fieldReadingRepository).saveAll(any());

        MonthlyFinalizationResult result = monthlyUploadService.finalizeUpload(3L);

        assertEquals("FINAL", upload.getStatus());
        assertEquals("FINAL", result.status());
        assertEquals(2027, result.workYear());
        assertEquals(1, result.workMonth());
        assertEquals(2, result.fieldReadingCount());
        assertEquals(List.of("Z001", "Z002"),
                result.includedZones().stream().map(MonthlyFinalizePreview.ZoneWorkSummary::zoneCode).toList());
        verify(fieldReadingRepository).saveAll(any());
        verify(activeWorkPeriodService).activate(java.time.YearMonth.of(2027, 1), 3L);
        List<FieldReading> fieldReadings = toFieldReadingList(savedReadings.get());
        assertEquals(List.of(10L, 12L), fieldReadings.stream()
                .map(reading -> reading.getMonthlyMeterData().getId()).toList());
        assertEquals(List.of("Z001", "Z002"), fieldReadings.stream()
                .map(reading -> reading.getZone().getZoneCode()).toList());
        assertEquals(List.of(FieldReadingStatus.PENDING, FieldReadingStatus.PENDING),
                fieldReadings.stream().map(FieldReading::getStatus).toList());
    }

    @Test
    void doesNotFinalizeUntilEveryDuplicateGroupHasAChoice() {
        MonthlyUpload upload = MonthlyUpload.builder()
                .id(3L)
                .area(new Area())
                .year(2026)
                .month(8)
                .status("UPLOADED")
                .build();
        MonthlyMeterData first = meterData(10L, "consumer-1");
        first.setZone(zone(new Area(), "Z001"));
        MonthlyMeterData second = meterData(11L, "consumer-1");
        second.setZone(zone(new Area(), "Z001"));
        when(monthlyUploadRepository.findByIdForUpdate(3L)).thenReturn(Optional.of(upload));
        when(monthlyMeterDataRepository.findAllByMonthlyUpload_IdOrderByIdAsc(3L))
                .thenReturn(List.of(first, second));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> monthlyUploadService.finalizeUpload(3L)
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        assertEquals("UPLOADED", upload.getStatus());
        verify(fieldReadingRepository, never()).saveAll(any());
    }

    private MockMultipartFile sampleWorkbook() throws IOException {
        return workbook("August", 2026, "1229", "1229-1.xlsx");
    }

    private MockMultipartFile workbook(String month, int year, String areaCode, String fileName)
            throws IOException {
        return workbook(month, year, areaCode, fileName, true);
    }

    private MockMultipartFile workbook(
            String month,
            int year,
            String areaCode,
            String fileName,
            boolean includeConsumerName
    ) throws IOException {
        try (XSSFWorkbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            var sheet = workbook.createSheet("Meter Data");
            Row header = sheet.createRow(0);
            String[] headers = {
                    "Bill Month", "Consumer No", "Zone Id", "Bill Year", "Meter Serial Id", "Previous Reading",
                    "Previous Date", "Current Reading", "Meter reading date", "Meter Status",
                    "Meter Status Type", "Remark", "A/c divn", "Area code", "Plot number", "Meter Size",
                    "Consumer Name"
            };
            for (int i = 0; i < headers.length; i++) {
                header.createCell(i).setCellValue(headers[i]);
            }

            Row data = sheet.createRow(1);
            data.createCell(0).setCellValue(month);
            data.createCell(1).setCellValue("1CKN");
            data.createCell(2).setCellValue("Z001");
            data.createCell(3).setCellValue(year);
            data.createCell(4).setCellValue("1CKN ~ 1500225");
            data.createCell(5).setCellValue(607554);
            data.createCell(6).setCellValue(LocalDate.of(2026, 8, 1).toString());
            data.createCell(7).setCellValue(619619);
            data.createCell(8).setCellValue(LocalDate.of(2026, 9, 1).toString());
            data.createCell(9).setCellValue("None");
            data.createCell(10).setCellValue("Working");
            data.createCell(12).setCellValue("DV047");
            data.createCell(13).setCellValue(areaCode);
            data.createCell(14).setCellValue("A-1");
            data.createCell(15).setCellValue("150");
            if (includeConsumerName) {
                data.createCell(16).setCellValue("Consumer One");
            }
            workbook.write(output);
            return new MockMultipartFile(
                    "files",
                    fileName,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    output.toByteArray()
            );
        }
    }

    private List<MonthlyMeterData> toList(Iterable<MonthlyMeterData> rows) {
        java.util.ArrayList<MonthlyMeterData> result = new java.util.ArrayList<>();
        rows.forEach(result::add);
        return result;
    }

    private List<FieldReading> toFieldReadingList(Iterable<FieldReading> rows) {
        java.util.ArrayList<FieldReading> result = new java.util.ArrayList<>();
        rows.forEach(result::add);
        return result;
    }

    private MonthlyMeterData meterData(Long id, String consumerNo) {
        MonthlyMeterData data = new MonthlyMeterData();
        data.setId(id);
        data.setConsumerNo(consumerNo);
        return data;
    }

    private Zone zone(Area area, String zoneCode) {
        Zone zone = new Zone();
        zone.setArea(area);
        zone.setZoneCode(zoneCode);
        return zone;
    }
}
