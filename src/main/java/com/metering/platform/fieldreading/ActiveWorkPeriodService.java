package com.metering.platform.fieldreading;

import com.metering.platform.upload.MonthlyUpload;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class ActiveWorkPeriodService {

    private final ActiveWorkPeriodRepository activeWorkPeriodRepository;
    private final FieldReadingRepository fieldReadingRepository;

    @Transactional(readOnly = true)
    public Optional<ActiveWorkPeriodDto> getActivePeriod() {
        return activeWorkPeriodRepository.findById(ActiveWorkPeriod.SINGLETON_ID)
                .map(this::toDto)
                .or(() -> fieldReadingRepository.findFirstByOrderByIdDesc().map(this::fromLatestReading));
    }

    @Transactional(readOnly = true)
    public Optional<YearMonth> getActiveYearMonth() {
        return getActivePeriod().map(period -> YearMonth.of(period.workYear(), period.workMonth()));
    }

    @Transactional
    public ActiveWorkPeriodDto activate(YearMonth period, Long sourceUploadId) {
        ActiveWorkPeriod activePeriod = activeWorkPeriodRepository
                .findById(ActiveWorkPeriod.SINGLETON_ID)
                .orElseGet(() -> ActiveWorkPeriod.builder()
                        .id(ActiveWorkPeriod.SINGLETON_ID)
                        .build());
        activePeriod.setWorkYear(period.getYear());
        activePeriod.setWorkMonth(period.getMonthValue());
        activePeriod.setSourceUploadId(sourceUploadId);
        activePeriod.setActivatedAt(LocalDateTime.now());
        return toDto(activeWorkPeriodRepository.save(activePeriod));
    }

    private ActiveWorkPeriodDto toDto(ActiveWorkPeriod period) {
        return new ActiveWorkPeriodDto(
                period.getWorkYear(),
                period.getWorkMonth(),
                period.getSourceUploadId(),
                period.getActivatedAt()
        );
    }

    private ActiveWorkPeriodDto fromLatestReading(FieldReading reading) {
        MonthlyUpload upload = reading.getMonthlyMeterData().getMonthlyUpload();
        YearMonth period = YearMonth.of(upload.getYear(), upload.getMonth()).plusMonths(1);
        return new ActiveWorkPeriodDto(period.getYear(), period.getMonthValue(), upload.getId(), null);
    }
}
