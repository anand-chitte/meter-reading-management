package com.metering.platform.fieldreading;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record FieldReadingManagerReviewDto(
        FieldReadingDto workItem,
        BigDecimal managerReading,
        String managerRemark,
        boolean photoAvailable,
        String reviewedBy,
        LocalDateTime reviewedAt
) {
    public static FieldReadingManagerReviewDto from(
            FieldReading fieldReading,
            FieldReadingManagerReview review
    ) {
        return new FieldReadingManagerReviewDto(
                FieldReadingDto.from(fieldReading),
                review == null ? null : review.getReading(),
                review == null ? null : review.getRemark(),
                review != null && review.getPhotoObjectKey() != null && !review.getPhotoObjectKey().isBlank(),
                review == null ? null : review.getReviewedBy(),
                review == null ? null : review.getReviewedAt()
        );
    }
}
