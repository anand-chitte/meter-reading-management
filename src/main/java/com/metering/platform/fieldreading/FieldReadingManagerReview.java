package com.metering.platform.fieldreading;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "field_reading_manager_review",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_field_reading_manager_review_work",
                columnNames = "field_reading_id"
        )
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FieldReadingManagerReview {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "field_reading_id", nullable = false)
    private FieldReading fieldReading;

    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal reading;

    @Column(columnDefinition = "TEXT")
    private String remark;

    @Column(name = "photo_object_key", nullable = false, columnDefinition = "TEXT")
    private String photoObjectKey;

    @Column(name = "reviewed_by", nullable = false, length = 100)
    private String reviewedBy;

    @Column(name = "reviewed_at", nullable = false)
    private LocalDateTime reviewedAt;
}
