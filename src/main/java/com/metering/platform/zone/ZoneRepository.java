package com.metering.platform.zone;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ZoneRepository extends JpaRepository<Zone, Long> {

    List<Zone> findAllByArea_Id(Long areaId);

    boolean existsByArea_IdAndZoneCode(Long areaId, String zoneCode);

    boolean existsByArea_IdAndZoneCodeAndIdNot(Long areaId, String zoneCode, Long id);
}
