package com.metering.platform.fieldreading;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class FieldReadingManagerReviewService {

    private static final long MAX_PHOTO_SIZE = 5L * 1024 * 1024;

    private final FieldReadingRepository fieldReadingRepository;
    private final FieldReadingManagerReviewRepository reviewRepository;
    private final S3Client s3Client;
    private final FieldReadingStorageProperties storageProperties;

    @Transactional(readOnly = true)
    public FieldReadingManagerReviewDto getReview(Long fieldReadingId) {
        FieldReading fieldReading = fieldReadingRepository.findDetailsById(fieldReadingId)
                .orElseThrow(() -> notFound(fieldReadingId));
        FieldReadingManagerReview review = reviewRepository.findByFieldReadingId(fieldReadingId).orElse(null);
        return FieldReadingManagerReviewDto.from(fieldReading, review);
    }

    @Transactional
    public FieldReadingManagerReviewDto saveReview(
            Long fieldReadingId,
            BigDecimal readingValue,
            String remark,
            MultipartFile photo,
            String reviewedBy
    ) {
        if (readingValue == null || readingValue.signum() < 0 || readingValue.scale() > 3
                || readingValue.precision() - readingValue.scale() > 11
                || readingValue.precision() > 14) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Reading must be non-negative and have at most 14 digits with 3 decimal places"
            );
        }
        validatePhoto(photo);
        if (reviewedBy == null || reviewedBy.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authenticated manager identity is required");
        }

        FieldReading fieldReading = fieldReadingRepository.findByIdForUpdate(fieldReadingId)
                .orElseThrow(() -> notFound(fieldReadingId));
        FieldReadingManagerReview review = reviewRepository.findByFieldReadingId(fieldReadingId)
                .orElseGet(() -> FieldReadingManagerReview.builder()
                        .fieldReading(fieldReading)
                        .build());
        String oldObjectKey = review.getPhotoObjectKey();
        String objectKey = "field-reading-reviews/" + fieldReadingId + "/" + UUID.randomUUID()
                + extensionFor(photo.getContentType());

        uploadPhoto(photo, objectKey);
        review.setReading(readingValue);
        review.setRemark(remark == null || remark.isBlank() ? null : remark.trim());
        review.setPhotoObjectKey(objectKey);
        review.setReviewedBy(reviewedBy);
        review.setReviewedAt(LocalDateTime.now());
        try {
            FieldReadingManagerReview saved = reviewRepository.saveAndFlush(review);
            if (oldObjectKey != null && !oldObjectKey.equals(objectKey)) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        try {
                            s3Client.deleteObject(DeleteObjectRequest.builder()
                                    .bucket(storageProperties.getBucket())
                                    .key(oldObjectKey)
                                    .build());
                        } catch (SdkException exception) {
                            log.warn("Could not remove replaced manager-review photo for field reading {}", fieldReadingId, exception);
                        }
                    }
                });
            }
            return FieldReadingManagerReviewDto.from(fieldReading, saved);
        } catch (DataAccessException exception) {
            try {
                s3Client.deleteObject(DeleteObjectRequest.builder()
                        .bucket(storageProperties.getBucket())
                        .key(objectKey)
                        .build());
            } catch (RuntimeException cleanupException) {
                exception.addSuppressed(cleanupException);
            }
            throw exception;
        }
    }

    private void validatePhoto(MultipartFile photo) {
        if (photo == null || photo.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A photo is required to complete manager review");
        }
        if (photo.getSize() > MAX_PHOTO_SIZE) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Photo must be 5 MB or smaller");
        }
        String contentType = photo.getContentType();
        if (!MediaType.IMAGE_JPEG_VALUE.equalsIgnoreCase(contentType)
                && !MediaType.IMAGE_PNG_VALUE.equalsIgnoreCase(contentType)
                && !"image/webp".equalsIgnoreCase(contentType)
                && !"image/avif".equalsIgnoreCase(contentType)) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Photo must be JPEG, PNG, WebP, or AVIF");
        }
    }

    private String extensionFor(String contentType) {
        return switch (contentType.toLowerCase(Locale.ROOT)) {
            case MediaType.IMAGE_JPEG_VALUE -> ".jpg";
            case MediaType.IMAGE_PNG_VALUE -> ".png";
            case "image/webp" -> ".webp";
            case "image/avif" -> ".avif";
            default -> throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Unsupported photo type");
        };
    }

    private void uploadPhoto(MultipartFile photo, String objectKey) {
        try (var input = photo.getInputStream()) {
            s3Client.putObject(
                    PutObjectRequest.builder()
                            .bucket(storageProperties.getBucket())
                            .key(objectKey)
                            .contentType(photo.getContentType())
                            .build(),
                    RequestBody.fromInputStream(input, photo.getSize())
            );
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read uploaded photo", exception);
        }
    }

    private ResponseStatusException notFound(Long fieldReadingId) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Field reading not found: " + fieldReadingId);
    }
}
