package com.metering.platform.area;

import com.metering.platform.division.Division;

public class AreaMapper {

    public static AreaDto mapToDto(Area area) {
        return AreaDto.builder()
                .areaId(area.getId())
                .divisionCode(area.getDivision().getDivisionCode())
                .areaCode(area.getAreaCode())
                .areaName(area.getAreaName())
                .build();
    }

    public static Area mapToEntity(AreaDto areaDto, Division division) {
        return Area.builder()
                .division(division)
                .areaCode(areaDto.getAreaCode())
                .areaName(areaDto.getAreaName())
                .build();
    }
}
