package com.metering.platform.upload;

import com.metering.platform.zone.Zone;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "monthly_meter_data")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MonthlyMeterData {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "monthly_upload_id", nullable = false)
    private MonthlyUpload monthlyUpload;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "zone_id")
    private Zone zone;

    @Column(name = "consumer_no", nullable = false, length = 100)
    private String consumerNo;

    @Column(name = "consumer_name", length = 200)
    private String consumerName;

    @Column(name = "plot_no", length = 100)
    private String plotNo;

    @Column(name = "meter_serial", length = 100)
    private String meterSerial;

    @Column(name = "previous_reading", precision = 14, scale = 3)
    private BigDecimal previousReading;

    @Column(name = "previous_date")
    private LocalDate previousDate;

    @Column(name = "excel_current_reading", precision = 14, scale = 3)
    private BigDecimal excelCurrentReading;

    @Column(name = "excel_reading_date")
    private LocalDate excelReadingDate;

    @Column(name = "meter_size", length = 50)
    private String meterSize;

    @Column(name = "meter_status", length = 50)
    private String meterStatus;

    @Column(name = "meter_status_type", length = 100)
    private String meterStatusType;

    @Column(name = "remark", columnDefinition = "TEXT")
    private String remark;

    @Column(name = "selected_for_field_work")
    private Boolean selectedForFieldWork;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
