package com.metering.platform.fieldreading;

import java.util.List;

public record ActiveFieldReadingPage(
        Integer workYear,
        Integer workMonth,
        List<FieldReadingDto> content,
        int page,
        int size,
        long totalElements,
        int totalPages
) {
}
