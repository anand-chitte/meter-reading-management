package com.metering.platform.area;

import com.metering.platform.common.ResponseDto;
import com.metering.platform.constants.AreaConstants;
import com.metering.platform.constants.GlobalConstants;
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
@RequestMapping("/api/v1/areas")
public class AreaController {

    private final AreaService areaService;

    @PostMapping
    public ResponseEntity<ResponseDto> createArea(@Valid @RequestBody AreaDto areaDto) {
        log.info("Received request to create area '{}' for division '{}'",
                areaDto.getAreaCode(), areaDto.getDivisionCode());
        areaService.createArea(areaDto);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(new ResponseDto(AreaConstants.STATUS_201, AreaConstants.MESSAGE_201));
    }

    @GetMapping("/{divisionCode}/{areaCode}")
    public ResponseEntity<AreaDto> getArea(
            @PathVariable String divisionCode,
            @PathVariable String areaCode) {
        log.debug("Received request to retrieve area '{}' for division '{}'", areaCode, divisionCode);
        return ResponseEntity.ok(areaService.getArea(divisionCode, areaCode));
    }

    @GetMapping("/division/{divisionCode}")
    public ResponseEntity<List<AreaDto>> getAreasByDivision(@PathVariable String divisionCode) {
        log.debug("Received request to retrieve areas for division '{}'", divisionCode);
        return ResponseEntity.ok(areaService.getAreasByDivision(divisionCode));
    }

    @PutMapping("/{divisionCode}/{areaCode}")
    public ResponseEntity<ResponseDto> updateArea(
            @PathVariable String divisionCode,
            @PathVariable String areaCode,
            @Valid @RequestBody AreaDto areaDto) {
        log.info("Received request to update area '{}' for division '{}'", areaCode, divisionCode);
        areaService.updateArea(divisionCode, areaCode, areaDto);
        return ResponseEntity
                .status(HttpStatus.OK)
                .body(new ResponseDto(GlobalConstants.STATUS_200, GlobalConstants.MESSAGE_200));
    }
}
