package com.metering.platform.division;

import com.metering.platform.exception.ResourceAlreadyExistsException;
import com.metering.platform.exception.ResourceNotFoundException;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@AllArgsConstructor
public class DivisionService {

    private final DivisionRepository divisionRepository;

    public void createDivision(DivisionDto divisionDto) {
        Division division = DivisionMapper.mapToEntity(divisionDto);
        divisionRepository.findByDivisionCode(division.getDivisionCode()).ifPresent(existingDivision -> {
            log.warn("Division creation rejected because code '{}' already exists", division.getDivisionCode());
            throw new ResourceAlreadyExistsException("Division with code " + division.getDivisionCode() + " already exists.");
        });
        divisionRepository.save(division);
        log.info("Created division with code '{}'", division.getDivisionCode());
    }

    public boolean updateDivision(@Valid DivisionDto divisionDto) {
        Division division = divisionRepository.findByDivisionCode(divisionDto.getDivisionCode())
                .orElseThrow(() -> {
                    log.warn("Division update failed because code '{}' was not found", divisionDto.getDivisionCode());
                    return new ResourceNotFoundException("Division not found with code: " + divisionDto.getDivisionCode());
                });
        division.setDivisionName(divisionDto.getDivisionName());
        divisionRepository.save(division);
        log.info("Updated division with code '{}'", divisionDto.getDivisionCode());
        return true;
    }

    public List<DivisionDto> getAllDivisions() {
        List<DivisionDto> divisions = divisionRepository.findAll().stream()
                .map(DivisionMapper::mapToDto)
                .collect(Collectors.toList());
        log.debug("Retrieved {} divisions", divisions.size());
        return divisions;
    }

    public DivisionDto getDivisionByCode(String divisionCode) {
        Division division = divisionRepository.findByDivisionCode(divisionCode)
                .orElseThrow(() -> {
                    log.warn("Division lookup failed because code '{}' was not found", divisionCode);
                    return new ResourceNotFoundException("Division not found with code: " + divisionCode);
                });
        log.debug("Retrieved division with code '{}'", divisionCode);
        return DivisionMapper.mapToDto(division);
    }
}
