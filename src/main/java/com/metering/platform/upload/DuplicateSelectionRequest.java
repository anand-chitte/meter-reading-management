package com.metering.platform.upload;

public record DuplicateSelectionRequest(
        String consumerNo,
        Long selectedRowId
) {
}
