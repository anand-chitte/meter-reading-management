package com.metering.platform.fieldreading;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "active_work_period")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ActiveWorkPeriod {

    public static final Long SINGLETON_ID = 1L;

    @Id
    private Long id;

    @Column(name = "work_year", nullable = false)
    private Integer workYear;

    @Column(name = "work_month", nullable = false)
    private Integer workMonth;

    @Column(name = "source_upload_id")
    private Long sourceUploadId;

    @Column(name = "activated_at", nullable = false)
    private LocalDateTime activatedAt;
}
