package com.metering.platform.fieldreading;

import com.metering.platform.area.Area;
import com.metering.platform.division.Division;
import com.metering.platform.upload.MonthlyMeterData;
import com.metering.platform.upload.MonthlyUpload;
import com.metering.platform.zone.Zone;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.time.YearMonth;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FieldReadingServiceTest {

    @Mock
    private FieldReadingRepository fieldReadingRepository;

    @Mock
    private ActiveWorkPeriodService activeWorkPeriodService;

    @Test
    void filtersActiveWorkUsingThePersistedBackendPeriod() {
        when(activeWorkPeriodService.getActiveYearMonth()).thenReturn(Optional.of(YearMonth.of(2027, 1)));
        when(fieldReadingRepository.findByFilters(
                null,
                null,
                null,
                null,
                2027,
                1,
                null,
                PageRequest.of(0, 100)
        )).thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 100), 0));
        FieldReadingService service = new FieldReadingService(fieldReadingRepository, activeWorkPeriodService);

        ActiveFieldReadingPage result = service.getActiveFieldReadings(0, 100);

        assertEquals(2027, result.workYear());
        assertEquals(1, result.workMonth());
        assertEquals(0, result.totalElements());
    }

    @Test
    void returnsNoActivePeriodWhenNoneWasActivated() {
        when(activeWorkPeriodService.getActiveYearMonth()).thenReturn(Optional.empty());
        FieldReadingService service = new FieldReadingService(fieldReadingRepository, activeWorkPeriodService);

        ActiveFieldReadingPage result = service.getActiveFieldReadings(0, 100);

        assertEquals(null, result.workYear());
        assertEquals(null, result.workMonth());
        assertEquals(List.of(), result.content());
    }

    @Test
    void returnsFieldReadingsWithSourceAndWorkPeriods() {
        MonthlyUpload upload = MonthlyUpload.builder()
                .year(2026)
                .month(9)
                .area(area())
                .build();
        MonthlyMeterData meterData = MonthlyMeterData.builder()
                .id(27L)
                .consumerNo("consumer-1")
                .plotNo("P-101")
                .previousReading(new java.math.BigDecimal("100.000"))
                .excelCurrentReading(new java.math.BigDecimal("110.000"))
                .monthlyUpload(upload)
                .build();
        FieldReading reading = FieldReading.builder()
                .id(8L)
                .monthlyMeterData(meterData)
                .zone(zone())
                .status(FieldReadingStatus.PENDING)
                .build();
        when(fieldReadingRepository.findByFilters(
                "PENDING",
                null,
                null,
                null,
                null,
                null,
                null,
                PageRequest.of(1, 25)
        )).thenReturn(new PageImpl<>(List.of(reading), PageRequest.of(1, 25), 26));
        FieldReadingService service = new FieldReadingService(fieldReadingRepository, activeWorkPeriodService);

        FieldReadingPage result = service.getFieldReadings(1, 25, "pending", null, null, null, null, null, null);

        assertEquals(1, result.page());
        assertEquals(26, result.totalElements());
        assertEquals(2026, result.content().get(0).workYear());
        assertEquals(10, result.content().get(0).workMonth());
        assertEquals(new java.math.BigDecimal("110.000"), result.content().get(0).previousReading());
        assertEquals("DV047", result.content().get(0).divisionCode());
        assertEquals("Z001", result.content().get(0).zoneCode());
        assertEquals("P-101", result.content().get(0).plotNo());
        assertEquals(false, result.content().get(0).photoAvailable());
        verify(fieldReadingRepository).findByFilters(
                "PENDING",
                null,
                null,
                null,
                null,
                null,
                null,
                PageRequest.of(1, 25)
        );
    }

    @Test
    void rejectsUnknownStatus() {
        FieldReadingService service = new FieldReadingService(fieldReadingRepository, activeWorkPeriodService);
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.getFieldReadings(0, 50, "INVALID", null, null, null, null, null, null)
        );
        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    }

    @Test
    void rejectsIncompleteWorkPeriodFilter() {
        FieldReadingService service = new FieldReadingService(fieldReadingRepository, activeWorkPeriodService);
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.getFieldReadings(0, 50, null, null, null, null, 2026, null, null)
        );
        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    }

    @Test
    void retrievesSingleReadingForAdminReview() {
        MonthlyUpload upload = MonthlyUpload.builder()
                .year(2026)
                .month(9)
                .area(area())
                .build();
        MonthlyMeterData meterData = MonthlyMeterData.builder()
                .id(27L)
                .consumerNo("consumer-1")
                .monthlyUpload(upload)
                .build();
        FieldReading reading = FieldReading.builder()
                .id(8L)
                .monthlyMeterData(meterData)
                .zone(zone())
                .status(FieldReadingStatus.UPLOADED)
                .photoObjectKey("field-readings/8/photo.jpg")
                .build();
        when(fieldReadingRepository.findDetailsById(8L)).thenReturn(java.util.Optional.of(reading));
        FieldReadingService service = new FieldReadingService(fieldReadingRepository, activeWorkPeriodService);

        FieldReadingDto result = service.getFieldReading(8L);

        assertEquals("consumer-1", result.consumerNo());
        assertEquals(true, result.photoAvailable());
        assertEquals(10, result.workMonth());
    }

    private Area area() {
        Division division = new Division();
        division.setDivisionCode("DV047");
        Area area = new Area();
        area.setAreaCode("A01");
        area.setDivision(division);
        return area;
    }

    private Zone zone() {
        Zone zone = new Zone();
        zone.setId(4L);
        zone.setZoneCode("Z001");
        zone.setArea(area());
        return zone;
    }
}
