package com.metering.platform.fieldreading;

import com.metering.platform.upload.MonthlyMeterData;
import com.metering.platform.upload.MonthlyUpload;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.services.s3.S3Client;

import java.time.YearMonth;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FieldReadingSubmissionServiceTest {

    @Mock
    private FieldReadingRepository fieldReadingRepository;

    @Mock
    private ActiveWorkPeriodService activeWorkPeriodService;

    @Mock
    private S3Client s3Client;

    @Mock
    private FieldReadingStorageProperties storageProperties;

    @Test
    void rejectsSubmissionWhenTheReadingIsOutsideTheActivatedPeriod() {
        MonthlyUpload upload = MonthlyUpload.builder().year(2026).month(8).build();
        MonthlyMeterData meterData = MonthlyMeterData.builder().monthlyUpload(upload).build();
        FieldReading fieldReading = FieldReading.builder().monthlyMeterData(meterData).build();
        when(fieldReadingRepository.findDetailsById(7L)).thenReturn(Optional.of(fieldReading));
        when(activeWorkPeriodService.getActiveYearMonth()).thenReturn(Optional.of(YearMonth.of(2026, 10)));
        FieldReadingSubmissionService service = new FieldReadingSubmissionService(
                fieldReadingRepository,
                activeWorkPeriodService,
                s3Client,
                storageProperties
        );
        MockMultipartFile photo = new MockMultipartFile("photos", "meter.jpg", "image/jpeg", new byte[]{1});

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> service.submit(7L, null, null, List.of(photo), "worker")
        );

        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        verify(s3Client, never()).putObject(
                org.mockito.ArgumentMatchers.any(software.amazon.awssdk.services.s3.model.PutObjectRequest.class),
                org.mockito.ArgumentMatchers.any(software.amazon.awssdk.core.sync.RequestBody.class)
        );
    }
}
