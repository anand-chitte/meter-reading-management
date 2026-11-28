package com.metering.platform.upload;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.security.Principal;
import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/monthly-uploads")
public class MonthlyUploadController {

    private final MonthlyUploadService monthlyUploadService;

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<List<MonthlyUploadResult>> uploadFiles(
            @RequestParam("files") List<MultipartFile> files,
            Principal principal
    ) {
        List<MonthlyUploadResult> results = monthlyUploadService.uploadFiles(files, principal.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(results);
    }

    @GetMapping
    public ResponseEntity<List<MonthlyUploadSummary>> getUploads() {
        return ResponseEntity.ok(monthlyUploadService.getUploadSummaries());
    }

    @GetMapping("/{uploadId}/data")
    public ResponseEntity<MonthlyMeterDataPage> getMeterData(
            @PathVariable Long uploadId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size
    ) {
        return ResponseEntity.ok(monthlyUploadService.getMeterData(uploadId, page, size));
    }

    @GetMapping("/{uploadId}/duplicates")
    public ResponseEntity<List<MonthlyDuplicateGroup>> getDuplicateGroups(@PathVariable Long uploadId) {
        return ResponseEntity.ok(monthlyUploadService.getDuplicateGroups(uploadId));
    }

    @PutMapping("/{uploadId}/duplicate-selection")
    public ResponseEntity<MonthlyDuplicateGroup> selectDuplicateRow(
            @PathVariable Long uploadId,
            @RequestBody DuplicateSelectionRequest request
    ) {
        return ResponseEntity.ok(monthlyUploadService.selectDuplicateRow(uploadId, request));
    }

    @GetMapping("/{uploadId}/finalization-preview")
    public ResponseEntity<MonthlyFinalizePreview> getFinalizationPreview(@PathVariable Long uploadId) {
        return ResponseEntity.ok(monthlyUploadService.getFinalizationPreview(uploadId));
    }

    @PostMapping("/{uploadId}/finalize")
    public ResponseEntity<MonthlyFinalizationResult> finalizeUpload(@PathVariable Long uploadId) {
        return ResponseEntity.ok(monthlyUploadService.finalizeUpload(uploadId));
    }
}
