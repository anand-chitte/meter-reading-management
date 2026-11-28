package com.metering.platform.zone;

import com.metering.platform.area.Area;

public class ZoneMapper {

    public static ZoneDto mapToDto(Zone zone) {
        return ZoneDto.builder()
                .id(zone.getId())
                .areaId(zone.getArea().getId())
                .zoneCode(zone.getZoneCode())
                .zoneName(zone.getZoneName())
                .build();
    }

    public static Zone mapToEntity(ZoneDto zoneDto, Area area) {
        return Zone.builder()
                .area(area)
                .zoneCode(zoneDto.getZoneCode())
                .zoneName(zoneDto.getZoneName())
                .build();
    }
}
