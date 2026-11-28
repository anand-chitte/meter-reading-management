package com.metering.platform.zone;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Builder
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class ZoneDto {

    private Long id;

    @NotNull(message = "Area ID is required")
    private Long areaId;

    @NotBlank(message = "Zone code is required")
    private String zoneCode;

    private String zoneName;
}
