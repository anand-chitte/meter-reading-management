package com.metering.platform.upload;

import java.util.List;

public record MonthlyDuplicateGroup(
        String consumerNo,
        List<MonthlyMeterDataDto> rows
) {
}
