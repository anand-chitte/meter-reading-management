package com.metering.platform.upload;

import java.time.LocalDateTime;

public record MonthlyUploadSummary(
        Long uploadId,
        Long areaId,
        String divisionCode,
        String areaCode,
        Integer year,
        Integer month,
        String fileName,
        String status,
        String uploadedBy,
        LocalDateTime uploadedAt,
        long recordCount
) {
}
