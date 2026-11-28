package com.metering.platform.upload;

import com.metering.platform.area.Area;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "monthly_upload",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_monthly_upload_area_year_month",
                columnNames = {"area_id", "year", "month"}
        ),
        check = {
                @CheckConstraint(name = "ck_monthly_upload_month", constraint = "month BETWEEN 1 AND 12"),
                @CheckConstraint(
                        name = "ck_monthly_upload_status",
                        constraint = "status IN ('UPLOADED', 'FINAL', 'REPLACED')"
                )
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MonthlyUpload {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "area_id", nullable = false)
    private Area area;

    @Column(name = "year", nullable = false)
    private Integer year;

    @Column(name = "month", nullable = false)
    private Integer month;

    @Column(name = "file_name")
    private String fileName;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = "UPLOADED";

    @Column(name = "uploaded_by", length = 100)
    private String uploadedBy;

    @CreationTimestamp
    @Column(name = "uploaded_at", nullable = false, updatable = false)
    private LocalDateTime uploadedAt;
}
