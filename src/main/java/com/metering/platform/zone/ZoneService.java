package com.metering.platform.zone;

import com.metering.platform.area.Area;
import com.metering.platform.area.AreaRepository;
import com.metering.platform.exception.ResourceAlreadyExistsException;
import com.metering.platform.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class ZoneService {

    private final ZoneRepository zoneRepository;
    private final AreaRepository areaRepository;

    @Transactional
    public void createZone(ZoneDto zoneDto) {
        Area area = getArea(zoneDto.getAreaId());
        if (zoneRepository.existsByArea_IdAndZoneCode(zoneDto.getAreaId(), zoneDto.getZoneCode())) {
            throw new ResourceAlreadyExistsException(
                    "Zone with code " + zoneDto.getZoneCode() + " already exists in area " + zoneDto.getAreaId() + ".");
        }

        zoneRepository.save(ZoneMapper.mapToEntity(zoneDto, area));
        log.info("Created zone '{}' for area '{}'", zoneDto.getZoneCode(), zoneDto.getAreaId());
    }

    @Transactional(readOnly = true)
    public ZoneDto getZone(Long id) {
        return ZoneMapper.mapToDto(findZone(id));
    }

    @Transactional(readOnly = true)
    public List<ZoneDto> getZonesByArea(Long areaId) {
        getArea(areaId);
        return zoneRepository.findAllByArea_Id(areaId).stream()
                .map(ZoneMapper::mapToDto)
                .toList();
    }

    @Transactional
    public void updateZone(Long id, ZoneDto zoneDto) {
        Zone zone = findZone(id);
        Area area = getArea(zoneDto.getAreaId());
        if (zoneRepository.existsByArea_IdAndZoneCodeAndIdNot(
                zoneDto.getAreaId(), zoneDto.getZoneCode(), id)) {
            throw new ResourceAlreadyExistsException(
                    "Zone with code " + zoneDto.getZoneCode() + " already exists in area " + zoneDto.getAreaId() + ".");
        }

        zone.setArea(area);
        zone.setZoneCode(zoneDto.getZoneCode());
        zone.setZoneName(zoneDto.getZoneName());
        zoneRepository.save(zone);
        log.info("Updated zone '{}' in area '{}'", id, zoneDto.getAreaId());
    }

    private Zone findZone(Long id) {
        return zoneRepository.findById(id)
                .orElseThrow(() -> {
                    log.warn("Zone lookup failed because ID '{}' was not found", id);
                    return new ResourceNotFoundException("Zone not found with ID: " + id);
                });
    }

    private Area getArea(Long areaId) {
        return areaRepository.findById(areaId)
                .orElseThrow(() -> {
                    log.warn("Area lookup failed because ID '{}' was not found", areaId);
                    return new ResourceNotFoundException("Area not found with ID: " + areaId);
                });
    }
}
