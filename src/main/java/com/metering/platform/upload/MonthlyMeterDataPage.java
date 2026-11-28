package com.metering.platform.upload;

import java.util.List;

public record MonthlyMeterDataPage(
        List<MonthlyMeterDataDto> content,
        int page,
        int size,
        long totalElements,
        int totalPages
) {
}
