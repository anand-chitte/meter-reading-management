package com.metering.platform.division;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Builder
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class DivisionDto {
    @NotBlank(message = "Division code is required")
    private String divisionCode;
    @NotBlank(message = "Division name is required")
    private String divisionName;
}
