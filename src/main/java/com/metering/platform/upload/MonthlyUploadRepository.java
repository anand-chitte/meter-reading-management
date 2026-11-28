package com.metering.platform.upload;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.Optional;

@Repository
public interface MonthlyUploadRepository extends JpaRepository<MonthlyUpload, Long> {

    boolean existsByArea_IdAndYearAndMonth(Long areaId, Integer year, Integer month);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select upload from MonthlyUpload upload where upload.id = :uploadId")
    Optional<MonthlyUpload> findByIdForUpdate(@Param("uploadId") Long uploadId);

    @Query("""
            select new com.metering.platform.upload.MonthlyUploadSummary(
                upload.id,
                area.id,
                division.divisionCode,
                area.areaCode,
                upload.year,
                upload.month,
                upload.fileName,
                upload.status,
                upload.uploadedBy,
                upload.uploadedAt,
                count(data.id)
            )
            from MonthlyUpload upload
            join upload.area area
            join area.division division
            left join MonthlyMeterData data on data.monthlyUpload = upload
            group by upload.id, area.id, division.divisionCode, area.areaCode,
                     upload.year, upload.month, upload.fileName, upload.status,
                     upload.uploadedBy, upload.uploadedAt
            order by upload.uploadedAt desc, upload.id desc
            """)
    List<MonthlyUploadSummary> findAllSummaries();
}
