package com.metering.platform.fieldreading;

public record FieldReadingLocationOption(
        String divisionCode,
        String divisionName,
        Long areaId,
        String areaCode,
        String areaName,
        Long zoneId,
        String zoneCode,
        String zoneName
) {
}
