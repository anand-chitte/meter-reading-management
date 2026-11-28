package com.metering.platform.area;

import com.metering.platform.division.Division;
import com.metering.platform.division.DivisionRepository;
import com.metering.platform.exception.ResourceAlreadyExistsException;
import com.metering.platform.exception.ResourceNotFoundException;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Slf4j
@Service
@AllArgsConstructor
public class AreaService {

    private final AreaRepository areaRepository;
    private final DivisionRepository divisionRepository;

    @Transactional
    public void createArea(AreaDto areaDto) {
        Division division = getDivision(areaDto.getDivisionCode());
        if (areaRepository.existsByDivision_DivisionCodeAndAreaCode(
                areaDto.getDivisionCode(), areaDto.getAreaCode())) {
            log.warn("Area creation rejected because code '{}' already exists in division '{}'",
                    areaDto.getAreaCode(), areaDto.getDivisionCode());
            throw new ResourceAlreadyExistsException(
                    "Area with code " + areaDto.getAreaCode() + " already exists in division "
                            + areaDto.getDivisionCode() + ".");
        }

        areaRepository.save(AreaMapper.mapToEntity(areaDto, division));
        log.info("Created area '{}' for division '{}'", areaDto.getAreaCode(), areaDto.getDivisionCode());
    }

    @Transactional(readOnly = true)
    public AreaDto getArea(String divisionCode, String areaCode) {
        Area area = findArea(divisionCode, areaCode);
        return AreaMapper.mapToDto(area);
    }

    @Transactional(readOnly = true)
    public List<AreaDto> getAreasByDivision(String divisionCode) {
        getDivision(divisionCode);
        return areaRepository.findAllByDivision_DivisionCode(divisionCode).stream()
                .map(AreaMapper::mapToDto)
                .toList();
    }

    @Transactional
    public void updateArea(String divisionCode, String areaCode, AreaDto areaDto) {
        if (!divisionCode.equals(areaDto.getDivisionCode()) || !areaCode.equals(areaDto.getAreaCode())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Area codes in the request body must match the URL.");
        }
        Area area = findArea(divisionCode, areaCode);
        area.setAreaName(areaDto.getAreaName());
        areaRepository.save(area);
        log.info("Updated area '{}' for division '{}'", areaCode, divisionCode);
    }

    private Area findArea(String divisionCode, String areaCode) {
        return areaRepository.findByDivision_DivisionCodeAndAreaCode(divisionCode, areaCode)
                .orElseThrow(() -> {
                    log.warn("Area lookup failed for code '{}' in division '{}'", areaCode, divisionCode);
                    return new ResourceNotFoundException(
                            "Area not found with code: " + areaCode + " in division: " + divisionCode);
                });
    }

    private Division getDivision(String divisionCode) {
        return divisionRepository.findByDivisionCode(divisionCode)
                .orElseThrow(() -> {
                    log.warn("Division lookup failed because code '{}' was not found", divisionCode);
                    return new ResourceNotFoundException("Division not found with code: " + divisionCode);
                });
    }
}
