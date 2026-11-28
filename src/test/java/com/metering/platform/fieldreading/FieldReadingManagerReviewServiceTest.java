package com.metering.platform.fieldreading;

import com.metering.platform.area.Area;
import com.metering.platform.division.Division;
import com.metering.platform.upload.MonthlyMeterData;
import com.metering.platform.upload.MonthlyUpload;
import com.metering.platform.zone.Zone;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.services.s3.S3Client;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FieldReadingManagerReviewServiceTest {

    @Mock
    private FieldReadingRepository fieldReadingRepository;

    @Mock
    private FieldReadingManagerReviewRepository reviewRepository;

    @Mock
    private S3Client s3Client;

    private FieldReadingManagerReviewService service;

    @BeforeEach
    void setUp() {
        FieldReadingStorageProperties properties = new FieldReadingStorageProperties();
        properties.setBucket("metering-test");
        service = new FieldReadingManagerReviewService(
                fieldReadingRepository,
                reviewRepository,
                s3Client,
                properties
        );
    }

    @Test
    void requiresPhotoBeforeSavingReview() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.saveReview(8L, new BigDecimal("120.000"), "checked", null, "manager")
        );

        assertEquals(400, exception.getStatusCode().value());
        verify(fieldReadingRepository, never()).findByIdForUpdate(8L);
    }

    @Test
    void savesManagerReadingRemarkAndPhotoReference() {
        FieldReading workItem = workItem();
        when(fieldReadingRepository.findByIdForUpdate(8L)).thenReturn(Optional.of(workItem));
        when(reviewRepository.findByFieldReadingId(8L)).thenReturn(Optional.empty());
        when(reviewRepository.saveAndFlush(any(FieldReadingManagerReview.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        MockMultipartFile photo = new MockMultipartFile(
                "photo",
                "123456.jpg",
                "image/jpeg",
                new byte[]{1, 2, 3}
        );

        FieldReadingManagerReviewDto result = service.saveReview(
                8L,
                new BigDecimal("120.500"),
                "meter verified",
                photo,
                "manager"
        );

        assertEquals("consumer-1", result.workItem().consumerNo());
        assertEquals(new BigDecimal("120.500"), result.managerReading());
        assertEquals("meter verified", result.managerRemark());
        assertEquals("manager", result.reviewedBy());
        assertEquals(true, result.photoAvailable());
        verify(reviewRepository).saveAndFlush(argThat(review ->
                review.getFieldReading() == workItem
                        && review.getReading().equals(new BigDecimal("120.500"))
                        && review.getRemark().equals("meter verified")
                        && review.getPhotoObjectKey().startsWith("field-reading-reviews/8/")
                        && review.getReviewedBy().equals("manager")
        ));
        verify(s3Client).putObject(
                any(software.amazon.awssdk.services.s3.model.PutObjectRequest.class),
                any(software.amazon.awssdk.core.sync.RequestBody.class)
        );
    }

    @Test
    void rejectsUnsupportedPhotoTypes() {
        MockMultipartFile photo = new MockMultipartFile(
                "photo",
                "meter.gif",
                "image/gif",
                new byte[]{1, 2, 3}
        );

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.saveReview(8L, new BigDecimal("120.000"), null, photo, "manager")
        );

        assertEquals(415, exception.getStatusCode().value());
        verify(fieldReadingRepository, never()).findByIdForUpdate(8L);
    }

    private FieldReading workItem() {
        Division division = new Division();
        division.setDivisionCode("DV047");
        Area area = new Area();
        area.setAreaCode("A01");
        area.setDivision(division);
        MonthlyUpload upload = MonthlyUpload.builder().year(2026).month(9).area(area).build();
        MonthlyMeterData data = MonthlyMeterData.builder()
                .id(27L)
                .consumerNo("consumer-1")
                .monthlyUpload(upload)
                .build();
        Zone zone = new Zone();
        zone.setZoneCode("Z001");
        return FieldReading.builder()
                .id(8L)
                .monthlyMeterData(data)
                .zone(zone)
                .status(FieldReadingStatus.PENDING)
                .build();
    }
}
