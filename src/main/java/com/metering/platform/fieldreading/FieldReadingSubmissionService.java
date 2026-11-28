package com.metering.platform.fieldreading;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class FieldReadingSubmissionService {

    private static final int MAX_PHOTOS = 5;
    private static final long MAX_PHOTO_SIZE = 5L * 1024 * 1024;
    private static final List<String> SUPPORTED_IMAGE_TYPES = List.of(
            MediaType.IMAGE_JPEG_VALUE, MediaType.IMAGE_PNG_VALUE, "image/webp", "image/avif"
    );

    private final FieldReadingRepository fieldReadingRepository;
    private final ActiveWorkPeriodService activeWorkPeriodService;
    private final S3Client s3Client;
    private final FieldReadingStorageProperties storageProperties;

    @Transactional
    public FieldReadingDto submit(
            Long fieldReadingId,
            BigDecimal readingValue,
            String remark,
            List<MultipartFile> photos,
            String capturedBy
    ) {
        validateSubmission(readingValue, remark, photos, capturedBy);
        FieldReading fieldReading = fieldReadingRepository.findDetailsById(fieldReadingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Field reading not found: " + fieldReadingId));
        YearMonth workPeriod = YearMonth.of(
                fieldReading.getMonthlyMeterData().getMonthlyUpload().getYear(),
                fieldReading.getMonthlyMeterData().getMonthlyUpload().getMonth()
        ).plusMonths(1);
        YearMonth activePeriod = activeWorkPeriodService.getActiveYearMonth()
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.CONFLICT, "No active work period has been configured"));
        if (!workPeriod.equals(activePeriod)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only active-month field readings can be submitted");
        }

        List<String> uploadedKeys = new ArrayList<>();
        List<String> previousKeys = new ArrayList<>(fieldReading.getPhotoObjectKeys());
        if (previousKeys.isEmpty() && fieldReading.getPhotoObjectKey() != null
                && !fieldReading.getPhotoObjectKey().isBlank()) {
            previousKeys.add(fieldReading.getPhotoObjectKey());
        }
        try {
            for (MultipartFile photo : photos) {
                String key = "field-readings/" + fieldReadingId + "/" + UUID.randomUUID()
                        + extensionFor(photo.getContentType());
                uploadPhoto(photo, key);
                uploadedKeys.add(key);
            }
            fieldReading.setReading(readingValue);
            fieldReading.setRemark(remark == null || remark.isBlank() ? null : remark.trim());
            fieldReading.setPhotoObjectKeys(uploadedKeys);
            fieldReading.setPhotoObjectKey(uploadedKeys.get(0));
            fieldReading.setReadingDate(readingValue == null ? null : LocalDate.now().atStartOfDay());
            fieldReading.setCapturedBy(capturedBy);
            fieldReading.setCapturedAt(LocalDateTime.now());
            fieldReading.setSyncedAt(LocalDateTime.now());
            fieldReading.setStatus(FieldReadingStatus.SYNCED);
            FieldReading saved = fieldReadingRepository.saveAndFlush(fieldReading);
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        deletePhotos(previousKeys, fieldReadingId);
                    }

                    @Override
                    public void afterCompletion(int status) {
                        if (status != STATUS_COMMITTED) {
                            deletePhotos(uploadedKeys, fieldReadingId);
                        }
                    }
                });
            return FieldReadingDto.from(saved);
        } catch (RuntimeException exception) {
            deletePhotos(uploadedKeys, fieldReadingId);
            throw exception;
        }
    }

    private void validateSubmission(
            BigDecimal reading,
            String remark,
            List<MultipartFile> photos,
            String capturedBy
    ) {
        if (capturedBy == null || capturedBy.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authenticated field-worker identity is required");
        }
        if (reading != null && (reading.signum() < 0 || reading.scale() > 3
                || reading.precision() - reading.scale() > 11 || reading.precision() > 14)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Reading must be non-negative and have at most 14 digits with 3 decimal places"
            );
        }
        if (remark != null && remark.length() > 2000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Remark must be 2000 characters or fewer");
        }
        if (photos == null || photos.isEmpty() || photos.size() > MAX_PHOTOS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Submit between 1 and 5 photos");
        }
        for (MultipartFile photo : photos) {
            if (photo == null || photo.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Photos cannot be empty");
            }
            if (photo.getSize() > MAX_PHOTO_SIZE) {
                throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Each photo must be 5 MB or smaller");
            }
            if (photo.getContentType() == null || SUPPORTED_IMAGE_TYPES.stream()
                    .noneMatch(type -> type.equalsIgnoreCase(photo.getContentType()))) {
                throw new ResponseStatusException(
                        HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Photo must be JPEG, PNG, WebP, or AVIF");
            }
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

    private void deletePhotos(List<String> keys, Long fieldReadingId) {
        for (String key : keys) {
            try {
                s3Client.deleteObject(DeleteObjectRequest.builder()
                        .bucket(storageProperties.getBucket())
                        .key(key)
                        .build());
            } catch (SdkException exception) {
                log.warn("Could not remove photo for field reading {}", fieldReadingId, exception);
            }
        }
    }
}
