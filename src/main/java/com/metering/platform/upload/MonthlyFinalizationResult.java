package com.metering.platform.upload;

import java.util.List;

public record MonthlyFinalizationResult(
        Long uploadId,
        String status,
        Integer workYear,
        Integer workMonth,
        long fieldReadingCount,
        List<MonthlyFinalizePreview.ZoneWorkSummary> includedZones
) {
}
