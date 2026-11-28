package com.metering.platform.fieldreading;

import java.util.List;

public record FieldReadingPage(
        List<FieldReadingDto> content,
        int page,
        int size,
        long totalElements,
        int totalPages
) {
}
