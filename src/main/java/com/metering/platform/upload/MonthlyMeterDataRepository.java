package com.metering.platform.upload;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface MonthlyMeterDataRepository extends JpaRepository<MonthlyMeterData, Long> {

    Page<MonthlyMeterData> findAllByMonthlyUpload_IdOrderByIdAsc(Long uploadId, Pageable pageable);

    @Query("""
            select data
            from MonthlyMeterData data
            where data.monthlyUpload.id = :uploadId
              and data.consumerNo in (
                  select duplicate.consumerNo
                  from MonthlyMeterData duplicate
                  where duplicate.monthlyUpload.id = :uploadId
                  group by duplicate.consumerNo
                  having count(duplicate.id) > 1
              )
            order by data.consumerNo, data.id
            """)
    List<MonthlyMeterData> findDuplicateRowsByUploadId(@Param("uploadId") Long uploadId);

    List<MonthlyMeterData> findAllByMonthlyUpload_IdAndConsumerNoOrderByIdAsc(
            Long uploadId,
            String consumerNo
    );

    List<MonthlyMeterData> findAllByMonthlyUpload_IdOrderByIdAsc(Long uploadId);
}
