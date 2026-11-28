package com.metering.platform.fieldreading;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface FieldReadingManagerReviewRepository extends JpaRepository<FieldReadingManagerReview, Long> {

    Optional<FieldReadingManagerReview> findByFieldReadingId(Long fieldReadingId);
}
