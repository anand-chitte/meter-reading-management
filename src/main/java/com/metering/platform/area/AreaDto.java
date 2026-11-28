package com.metering.platform.area;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Builder
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class AreaDto {

    private Long areaId;

    @NotBlank(message = "Division code is required")
    private String divisionCode;

    @NotBlank(message = "Area code is required")
    private String areaCode;

    @NotBlank(message = "Area name is required")
    private String areaName;
}
