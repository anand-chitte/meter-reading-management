package com.metering.platform.area;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AreaRepository extends JpaRepository<Area, Long> {

    boolean existsByDivision_DivisionCodeAndAreaCode(String divisionCode, String areaCode);

    Optional<Area> findByDivision_DivisionCodeAndAreaCode(String divisionCode, String areaCode);

    List<Area> findAllByDivision_DivisionCode(String divisionCode);
}
