package com.metering.platform.fieldreading;

import com.metering.platform.upload.MonthlyMeterData;
import com.metering.platform.upload.MonthlyUpload;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.YearMonth;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ActiveWorkPeriodServiceTest {

    @Mock
    private ActiveWorkPeriodRepository activeWorkPeriodRepository;

    @Mock
    private FieldReadingRepository fieldReadingRepository;

    @Test
    void activatesAndPersistsThePeriodCreatedByUploadFinalization() {
        when(activeWorkPeriodRepository.findById(ActiveWorkPeriod.SINGLETON_ID)).thenReturn(Optional.empty());
        when(activeWorkPeriodRepository.save(any(ActiveWorkPeriod.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        ActiveWorkPeriodService service = new ActiveWorkPeriodService(
                activeWorkPeriodRepository,
                fieldReadingRepository
        );

        ActiveWorkPeriodDto result = service.activate(YearMonth.of(2027, 1), 42L);

        assertEquals(2027, result.workYear());
        assertEquals(1, result.workMonth());
        assertEquals(42L, result.sourceUploadId());
        verify(activeWorkPeriodRepository).save(any(ActiveWorkPeriod.class));
    }

    @Test
    void derivesTheInitialPeriodFromExistingFieldReadingsUntilActivatedStateExists() {
        MonthlyUpload upload = MonthlyUpload.builder().id(42L).year(2026).month(12).build();
        MonthlyMeterData meterData = MonthlyMeterData.builder().monthlyUpload(upload).build();
        FieldReading latestReading = FieldReading.builder().monthlyMeterData(meterData).build();
        when(activeWorkPeriodRepository.findById(ActiveWorkPeriod.SINGLETON_ID)).thenReturn(Optional.empty());
        when(fieldReadingRepository.findFirstByOrderByIdDesc()).thenReturn(Optional.of(latestReading));
        ActiveWorkPeriodService service = new ActiveWorkPeriodService(
                activeWorkPeriodRepository,
                fieldReadingRepository
        );

        ActiveWorkPeriodDto result = service.getActivePeriod().orElseThrow();

        assertEquals(2027, result.workYear());
        assertEquals(1, result.workMonth());
        assertEquals(42L, result.sourceUploadId());
        assertEquals(null, result.activatedAt());
    }
}
