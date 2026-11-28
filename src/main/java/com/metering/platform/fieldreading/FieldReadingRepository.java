package com.metering.platform.fieldreading;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import jakarta.persistence.LockModeType;
import java.util.List;

@Repository
public interface FieldReadingRepository extends JpaRepository<FieldReading, Long> {

    java.util.Optional<FieldReading> findFirstByOrderByIdDesc();

    @Query(
            value = """
                    select reading.*
                    from field_reading reading
                    join monthly_meter_data meter_data on meter_data.id = reading.monthly_meter_data_id
                    join monthly_upload upload on upload.id = meter_data.monthly_upload_id
                    join area on area.id = upload.area_id
                    join division on division.id = area.division_id
                    where (:status is null or reading.status = :status)
                      and (:divisionCode is null or division.division_code = :divisionCode)
                      and (:areaId is null or area.id = :areaId)
                      and (:zoneId is null or reading.zone_id = :zoneId)
                      and (:workYear is null or
                           case when upload.month = 12 then upload.year + 1 else upload.year end = :workYear)
                      and (:workMonth is null or
                           case when upload.month = 12 then 1 else upload.month + 1 end = :workMonth)
                      and (:search is null or
                           lower(meter_data.consumer_no) like concat('%', lower(:search), '%') or
                           lower(coalesce(meter_data.consumer_name, '')) like concat('%', lower(:search), '%') or
                           lower(coalesce(meter_data.plot_no, '')) like concat('%', lower(:search), '%'))
                    order by
                      case when meter_data.consumer_no ~ '^[0-9]+' then 0 else 1 end,
                      case when meter_data.consumer_no ~ '^[0-9]+'
                           then substring(meter_data.consumer_no from '^[0-9]+')::numeric end,
                      lower(regexp_replace(meter_data.consumer_no, '^[0-9]+', '')),
                      lower(meter_data.consumer_no),
                      reading.id
                    """,
            countQuery = """
                    select count(reading.id)
                    from field_reading reading
                    join monthly_meter_data meter_data on meter_data.id = reading.monthly_meter_data_id
                    join monthly_upload upload on upload.id = meter_data.monthly_upload_id
                    join area on area.id = upload.area_id
                    join division on division.id = area.division_id
                    where (:status is null or reading.status = :status)
                      and (:divisionCode is null or division.division_code = :divisionCode)
                      and (:areaId is null or area.id = :areaId)
                      and (:zoneId is null or reading.zone_id = :zoneId)
                      and (:workYear is null or
                           case when upload.month = 12 then upload.year + 1 else upload.year end = :workYear)
                      and (:workMonth is null or
                           case when upload.month = 12 then 1 else upload.month + 1 end = :workMonth)
                      and (:search is null or
                           lower(meter_data.consumer_no) like concat('%', lower(:search), '%') or
                           lower(coalesce(meter_data.consumer_name, '')) like concat('%', lower(:search), '%') or
                           lower(coalesce(meter_data.plot_no, '')) like concat('%', lower(:search), '%'))
                    """,
            nativeQuery = true
    )
    Page<FieldReading> findByFilters(
            @Param("status") String status,
            @Param("divisionCode") String divisionCode,
            @Param("areaId") Long areaId,
            @Param("zoneId") Long zoneId,
            @Param("workYear") Integer workYear,
            @Param("workMonth") Integer workMonth,
            @Param("search") String search,
            Pageable pageable
    );

    @Query("""
            select distinct new com.metering.platform.fieldreading.FieldReadingPeriod(
                case when upload.month = 12 then upload.year + 1 else upload.year end,
                case when upload.month = 12 then 1 else upload.month + 1 end
            )
            from FieldReading reading
            join reading.monthlyMeterData meterData
            join meterData.monthlyUpload upload
            """)
    List<FieldReadingPeriod> findAvailableWorkPeriods();

    @Query("""
            select distinct new com.metering.platform.fieldreading.FieldReadingLocationOption(
                division.divisionCode,
                division.divisionName,
                area.id,
                area.areaCode,
                area.areaName,
                zone.id,
                zone.zoneCode,
                zone.zoneName
            )
            from FieldReading reading
            join reading.zone zone
            join zone.area area
            join area.division division
            order by division.divisionCode, area.areaCode, zone.zoneCode
            """)
    List<FieldReadingLocationOption> findAvailableLocations();

    @Query("""
            select reading
            from FieldReading reading
            join fetch reading.monthlyMeterData meterData
            join fetch meterData.monthlyUpload upload
            join fetch upload.area area
            join fetch area.division
            join fetch reading.zone
            where reading.id = :id
            """)
    java.util.Optional<FieldReading> findDetailsById(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select reading from FieldReading reading where reading.id = :id")
    java.util.Optional<FieldReading> findByIdForUpdate(@Param("id") Long id);
}
