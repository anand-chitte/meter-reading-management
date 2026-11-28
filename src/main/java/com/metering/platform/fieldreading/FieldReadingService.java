package com.metering.platform.fieldreading;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.YearMonth;
import java.util.List;

@Service
@RequiredArgsConstructor
public class FieldReadingService {

    private final FieldReadingRepository fieldReadingRepository;
    private final ActiveWorkPeriodService activeWorkPeriodService;

    @Transactional(readOnly = true)
    public ActiveFieldReadingPage getActiveFieldReadings(int page, int size) {
        validatePagination(page, size);
        java.util.Optional<YearMonth> activePeriodOption = activeWorkPeriodService.getActiveYearMonth();
        if (activePeriodOption.isEmpty()) {
            return new ActiveFieldReadingPage(null, null, List.of(), page, Math.min(size, 100), 0, 0);
        }
        YearMonth activePeriod = activePeriodOption.get();
        FieldReadingPage readings = getFieldReadings(page, size, null, null, null, null,
                activePeriod.getYear(), activePeriod.getMonthValue(), null);
        return new ActiveFieldReadingPage(
                activePeriod.getYear(),
                activePeriod.getMonthValue(),
                readings.content(),
                readings.page(),
                readings.size(),
                readings.totalElements(),
                readings.totalPages()
        );
    }

    @Transactional(readOnly = true)
    public java.util.Optional<ActiveWorkPeriodDto> getActiveWorkPeriod() {
        return activeWorkPeriodService.getActivePeriod();
    }

    @Transactional(readOnly = true)
    public FieldReadingPage getFieldReadings(
            int page,
            int size,
            String statusValue,
            String divisionCode,
            Long areaId,
            Long zoneId,
            Integer workYear,
            Integer workMonth,
            String search
    ) {
        validatePagination(page, size);
        if ((workYear == null) != (workMonth == null)
                || workYear != null && (workYear < 1 || workMonth < 1 || workMonth > 12)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Work year and month must be valid and provided together");
        }
        FieldReadingStatus status = parseStatus(statusValue);
        Page<FieldReading> readings = fieldReadingRepository.findByFilters(
                status == null ? null : status.name(),
                divisionCode == null || divisionCode.isBlank() ? null : divisionCode,
                areaId,
                zoneId,
                workYear,
                workMonth,
                search == null || search.isBlank() ? null : search.trim(),
                PageRequest.of(page, Math.min(size, 100), Sort.unsorted())
        );
        return new FieldReadingPage(
                readings.getContent().stream().map(FieldReadingDto::from).toList(),
                readings.getNumber(),
                readings.getSize(),
                readings.getTotalElements(),
                readings.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public java.util.List<FieldReadingPeriod> getAvailableWorkPeriods() {
        return fieldReadingRepository.findAvailableWorkPeriods().stream()
                .sorted(java.util.Comparator.comparing(FieldReadingPeriod::year).reversed()
                        .thenComparing(FieldReadingPeriod::month, java.util.Comparator.reverseOrder()))
                .toList();
    }

    @Transactional(readOnly = true)
    public java.util.List<FieldReadingLocationOption> getAvailableLocations() {
        return fieldReadingRepository.findAvailableLocations();
    }

    @Transactional(readOnly = true)
    public FieldReadingDto getFieldReading(Long id) {
        return fieldReadingRepository.findDetailsById(id)
                .map(FieldReadingDto::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Field reading not found: " + id));
    }

    private FieldReadingStatus parseStatus(String statusValue) {
        if (statusValue == null || statusValue.isBlank()) {
            return null;
        }
        try {
            return FieldReadingStatus.valueOf(statusValue.trim().toUpperCase());
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown field-reading status: " + statusValue);
        }
    }

    private void validatePagination(int page, int size) {
        if (page < 0 || size < 1) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Page must be non-negative and size must be positive"
            );
        }
    }
}
