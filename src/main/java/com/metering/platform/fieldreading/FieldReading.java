package com.metering.platform.fieldreading;

import com.metering.platform.upload.MonthlyMeterData;
import com.metering.platform.zone.Zone;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.ColumnDefault;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(
        name = "field_reading",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_field_reading_monthly_meter_data",
                columnNames = "monthly_meter_data_id"
        ),
        indexes = @Index(
                name = "idx_field_reading_zone_status",
                columnList = "zone_id, status"
        ),
        check = {
                @CheckConstraint(
                        name = "ck_field_reading_ocr_confidence",
                        constraint = "ocr_confidence IS NULL OR ocr_confidence BETWEEN 0 AND 100"
                ),
                @CheckConstraint(
                        name = "ck_field_reading_status",
                        constraint = "status IN ('PENDING', 'UPLOADED', 'SYNCED', 'FAILED')"
                )
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FieldReading {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "monthly_meter_data_id", nullable = false)
    private MonthlyMeterData monthlyMeterData;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "zone_id", nullable = false)
    private Zone zone;

    @Column(precision = 14, scale = 3)
    private BigDecimal reading;

    @Column(name = "reading_date")
    private LocalDateTime readingDate;

    @Column(name = "photo_object_key", columnDefinition = "TEXT")
    private String photoObjectKey;

    @ElementCollection
    @CollectionTable(name = "field_reading_photos", joinColumns = @JoinColumn(name = "field_reading_id"))
    @Column(name = "object_key", nullable = false, columnDefinition = "TEXT")
    @Builder.Default
    private List<String> photoObjectKeys = new ArrayList<>();

    @Column(columnDefinition = "TEXT")
    private String remark;

    @Column(name = "ocr_reading", precision = 14, scale = 3)
    private BigDecimal ocrReading;

    @Column(name = "ocr_confidence", precision = 5, scale = 2)
    private BigDecimal ocrConfidence;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @ColumnDefault("'PENDING'")
    @Builder.Default
    private FieldReadingStatus status = FieldReadingStatus.PENDING;

    @Column(name = "captured_by", length = 100)
    private String capturedBy;

    @Column(name = "captured_at")
    private LocalDateTime capturedAt;

    @Column(name = "synced_at")
    private LocalDateTime syncedAt;
}
