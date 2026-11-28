package com.metering.platform.division;

import com.metering.platform.common.ResponseDto;
import com.metering.platform.constants.DivisionConstants;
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
@RequestMapping("/api/v1/divisions")
public class DivisionController {

    private final DivisionService divisionService;

    @PostMapping
    public ResponseEntity<ResponseDto> createDivision(@Valid @RequestBody DivisionDto divisionDto) {
        log.info("Received request to create division with code '{}'", divisionDto.getDivisionCode());
        divisionService.createDivision(divisionDto);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(new ResponseDto(DivisionConstants.STATUS_201, DivisionConstants.MESSAGE_201));
    }

    @GetMapping("/{divisionCode}")
    public ResponseEntity<DivisionDto> getDivisionByCode(@PathVariable String divisionCode) {
        log.debug("Received request to retrieve division with code '{}'", divisionCode);
        DivisionDto divisionDto = divisionService.getDivisionByCode(divisionCode);
        return ResponseEntity
                .status(HttpStatus.OK)
                .body(divisionDto);
    }

    @GetMapping
    public ResponseEntity<List<DivisionDto>> getAllDivisions() {
        log.debug("Received request to retrieve all divisions");
        List<DivisionDto> divisions = divisionService.getAllDivisions();
        return ResponseEntity.ok(divisions);
    }

    @PutMapping("/{divisionCode}")
    public ResponseEntity<ResponseDto> updateDivision(@Valid @RequestBody DivisionDto divisionDto) {
        log.info("Received request to update division with code '{}'", divisionDto.getDivisionCode());
        boolean isUpdated = divisionService.updateDivision(divisionDto);
        if (isUpdated) {
            return ResponseEntity
                    .status(HttpStatus.OK)
                    .body(new ResponseDto(GlobalConstants.STATUS_200, GlobalConstants.MESSAGE_200));
        } else {
            return ResponseEntity
                    .status(HttpStatus.EXPECTATION_FAILED)
                    .body(new ResponseDto(GlobalConstants.STATUS_417, GlobalConstants.MESSAGE_417_UPDATE));
        }
    }

}
