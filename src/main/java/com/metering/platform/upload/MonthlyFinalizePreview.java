package com.metering.platform.upload;

import java.util.List;

public record MonthlyFinalizePreview(
        Long uploadId,
        String uploadStatus,
        String divisionCode,
        String areaCode,
        Integer sourceYear,
        Integer sourceMonth,
        Integer workYear,
        Integer workMonth,
        long totalRows,
        long includedRows,
        long ignoredDuplicateRows,
        long unresolvedDuplicateGroups,
        long rowsWithoutZone,
        boolean canFinalize,
        List<ZoneWorkSummary> includedZones
) {
    public record ZoneWorkSummary(Long zoneId, String zoneCode, long consumerCount) {
    }
}
