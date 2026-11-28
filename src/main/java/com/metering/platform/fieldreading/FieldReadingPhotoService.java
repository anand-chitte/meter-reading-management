package com.metering.platform.fieldreading;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;

import java.io.IOException;
import java.io.InputStream;

@Service
@RequiredArgsConstructor
public class FieldReadingPhotoService {

    private final S3Client s3Client;
    private final FieldReadingRepository fieldReadingRepository;
    private final FieldReadingManagerReviewRepository reviewRepository;
    private final FieldReadingStorageProperties storageProperties;

    public Photo getPhoto(Long fieldReadingId) {
        FieldReading reading = fieldReadingRepository.findDetailsById(fieldReadingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Field reading not found: " + fieldReadingId
                ));
        String objectKey = reviewRepository.findByFieldReadingId(fieldReadingId)
                .map(FieldReadingManagerReview::getPhotoObjectKey)
                .filter(key -> !key.isBlank())
                .orElse(reading.getPhotoObjectKey());
        if (objectKey == null || objectKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No photo is available for this field reading");
        }

        return getPhoto(objectKey);
    }

    public Photo getManagerReviewPhoto(Long fieldReadingId) {
        String objectKey = reviewRepository.findByFieldReadingId(fieldReadingId)
                .map(FieldReadingManagerReview::getPhotoObjectKey)
                .filter(key -> !key.isBlank())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "No manager-review photo is available for this field reading"
                ));
        return getPhoto(objectKey);
    }

    private Photo getPhoto(String objectKey) {
        ResponseInputStream<GetObjectResponse> stream = s3Client.getObject(GetObjectRequest.builder()
                .bucket(storageProperties.getBucket())
                .key(objectKey)
                .build());
        String contentType = stream.response().contentType();
        MediaType mediaType = contentType == null || contentType.isBlank()
                ? MediaType.APPLICATION_OCTET_STREAM
                : MediaType.parseMediaType(contentType);
        if (!mediaType.equals(MediaType.IMAGE_JPEG)
                && !mediaType.equals(MediaType.IMAGE_PNG)
                && !mediaType.equals(MediaType.valueOf("image/webp"))
                && !mediaType.equals(MediaType.valueOf("image/avif"))) {
            try {
                stream.close();
            } catch (IOException exception) {
                throw new ResponseStatusException(
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "Could not close unsupported field-reading photo",
                        exception
                );
            }
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Stored object is not a supported image");
        }
        Long contentLength = stream.response().contentLength();
        return new Photo(stream, mediaType, contentLength == null ? -1 : contentLength);
    }

    public record Photo(InputStream inputStream, MediaType contentType, long contentLength) {
    }
}
