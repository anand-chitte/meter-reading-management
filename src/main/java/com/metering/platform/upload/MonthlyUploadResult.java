package com.metering.platform.upload;

public record MonthlyUploadResult(
        Long uploadId,
        Long areaId,
        Integer year,
        Integer month,
        String fileName,
        int recordCount
) {
}
