package com.metering.platform.division;

public class DivisionMapper {

    public static DivisionDto mapToDto(Division division) {
        return DivisionDto.builder()
                .divisionCode(division.getDivisionCode())
                .divisionName(division.getDivisionName())
                .build();
    }

    public static Division mapToEntity(DivisionDto divisionDto) {
        return Division.builder()
                .divisionCode(divisionDto.getDivisionCode())
                .divisionName(divisionDto.getDivisionName())
                .build();
    }
}
