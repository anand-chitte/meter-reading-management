package com.metering.platform.zone;

import com.metering.platform.common.ResponseDto;
import com.metering.platform.constants.GlobalConstants;
import com.metering.platform.constants.ZoneConstants;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Slf4j
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/zones")
public class ZoneController {

    private final ZoneService zoneService;

    @PostMapping
    public ResponseEntity<ResponseDto> createZone(@Valid @RequestBody ZoneDto zoneDto) {
        log.info("Received request to create zone '{}' for area '{}'", zoneDto.getZoneCode(), zoneDto.getAreaId());
        zoneService.createZone(zoneDto);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(new ResponseDto(ZoneConstants.STATUS_201, ZoneConstants.MESSAGE_201));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ZoneDto> getZone(@PathVariable Long id) {
        log.debug("Received request to retrieve zone '{}'", id);
        return ResponseEntity.ok(zoneService.getZone(id));
    }

    @GetMapping("/area/{areaId}")
    public ResponseEntity<List<ZoneDto>> getZonesByArea(@PathVariable Long areaId) {
        log.debug("Received request to retrieve zones for area '{}'", areaId);
        return ResponseEntity.ok(zoneService.getZonesByArea(areaId));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ResponseDto> updateZone(
            @PathVariable Long id,
            @Valid @RequestBody ZoneDto zoneDto) {
        log.info("Received request to update zone '{}'", id);
        zoneService.updateZone(id, zoneDto);
        return ResponseEntity.ok(new ResponseDto(GlobalConstants.STATUS_200, GlobalConstants.MESSAGE_200));
    }
}
