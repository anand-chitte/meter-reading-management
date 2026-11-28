package com.metering.platform.fieldreading;

import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.security.Principal;
import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/field-readings")
public class FieldReadingController {

    private final FieldReadingService fieldReadingService;
    private final FieldReadingSubmissionService submissionService;
    private final FieldReadingPhotoService fieldReadingPhotoService;
    private final FieldReadingManagerReviewService managerReviewService;

    @GetMapping
    public ResponseEntity<FieldReadingPage> getFieldReadings(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String divisionCode,
            @RequestParam(required = false) Long areaId,
            @RequestParam(required = false) Long zoneId,
            @RequestParam(required = false) Integer workYear,
            @RequestParam(required = false) Integer workMonth,
            @RequestParam(required = false) String search
    ) {
        return ResponseEntity.ok(fieldReadingService.getFieldReadings(
                page, size, status, divisionCode, areaId, zoneId, workYear, workMonth, search
        ));
    }

    @GetMapping("/active")
    public ResponseEntity<ActiveFieldReadingPage> getActiveFieldReadings(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "100") int size
    ) {
        return ResponseEntity.ok(fieldReadingService.getActiveFieldReadings(page, size));
    }

    @GetMapping("/active-period")
    public ResponseEntity<ActiveWorkPeriodDto> getActiveWorkPeriod() {
        return fieldReadingService.getActiveWorkPeriod()
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping(value = "/{id}/submission", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<FieldReadingDto> submitWorkerReading(
            @PathVariable Long id,
            @RequestParam(required = false) BigDecimal reading,
            @RequestParam(required = false) String remark,
            @RequestParam("photos") List<MultipartFile> photos,
            Principal principal
    ) {
        return ResponseEntity.ok(submissionService.submit(
                id, reading, remark, photos, principal == null ? null : principal.getName()));
    }

    @GetMapping("/work-periods")
    public ResponseEntity<java.util.List<FieldReadingPeriod>> getAvailableWorkPeriods() {
        return ResponseEntity.ok(fieldReadingService.getAvailableWorkPeriods());
    }

    @GetMapping("/locations")
    public ResponseEntity<java.util.List<FieldReadingLocationOption>> getAvailableLocations() {
        return ResponseEntity.ok(fieldReadingService.getAvailableLocations());
    }

    @GetMapping("/{id}")
    public ResponseEntity<FieldReadingDto> getFieldReading(@PathVariable Long id) {
        return ResponseEntity.ok(fieldReadingService.getFieldReading(id));
    }

    @GetMapping("/{id}/photo")
    public ResponseEntity<StreamingResponseBody> getFieldReadingPhoto(
            @PathVariable Long id
    ) {
        return photoResponse(fieldReadingPhotoService.getPhoto(id), id);
    }

    @GetMapping("/{id}/manager-review")
    public ResponseEntity<FieldReadingManagerReviewDto> getManagerReview(@PathVariable Long id) {
        return ResponseEntity.ok(managerReviewService.getReview(id));
    }

    @PutMapping(value = "/{id}/manager-review", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<FieldReadingManagerReviewDto> saveManagerReview(
            @PathVariable Long id,
            @RequestParam("reading") BigDecimal reading,
            @RequestParam(required = false) String remark,
            @RequestParam("photo") MultipartFile photo,
            Principal principal
    ) {
        return ResponseEntity.ok(managerReviewService.saveReview(
                id,
                reading,
                remark,
                photo,
                principal == null ? null : principal.getName()
        ));
    }

    @GetMapping("/{id}/manager-review/photo")
    public ResponseEntity<StreamingResponseBody> getManagerReviewPhoto(@PathVariable Long id) {
        return photoResponse(fieldReadingPhotoService.getManagerReviewPhoto(id), id);
    }

    private ResponseEntity<StreamingResponseBody> photoResponse(FieldReadingPhotoService.Photo photo, Long id) {
        StreamingResponseBody body = output -> {
            try (var input = photo.inputStream()) {
                input.transferTo(output);
            }
        };
        var response = ResponseEntity.ok()
                .contentType(photo.contentType())
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"field-reading-" + id + "\"");
        if (photo.contentLength() >= 0) {
            response.contentLength(photo.contentLength());
        }
        return response.body(body);
    }
}
