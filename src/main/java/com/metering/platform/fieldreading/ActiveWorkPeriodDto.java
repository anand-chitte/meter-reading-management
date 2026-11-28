package com.metering.platform.fieldreading;

import java.time.LocalDateTime;

public record ActiveWorkPeriodDto(
        Integer workYear,
        Integer workMonth,
        Long sourceUploadId,
        LocalDateTime activatedAt
) {
}
