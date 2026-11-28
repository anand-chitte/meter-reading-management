package com.metering.platform.fieldreading;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.mock.web.MockMultipartFile;

import java.math.BigDecimal;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class FieldReadingControllerTest {

    @Mock
    private FieldReadingService fieldReadingService;

    @Mock
    private FieldReadingSubmissionService submissionService;

    @Mock
    private FieldReadingPhotoService fieldReadingPhotoService;

    @Mock
    private FieldReadingManagerReviewService managerReviewService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(
                new FieldReadingController(fieldReadingService, submissionService, fieldReadingPhotoService, managerReviewService)
        ).build();
    }

    @Test
    void returnsActiveMonthWorkItems() throws Exception {
        when(fieldReadingService.getActiveFieldReadings(0, 100))
                .thenReturn(new ActiveFieldReadingPage(2026, 11, List.of(), 0, 100, 0, 0));

        mockMvc.perform(get("/api/v1/field-readings/active"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workYear").value(2026))
                .andExpect(jsonPath("$.workMonth").value(11))
                .andExpect(jsonPath("$.content").isArray());

        verify(fieldReadingService).getActiveFieldReadings(0, 100);
    }

    @Test
    void returnsConfiguredActiveWorkPeriod() throws Exception {
        when(fieldReadingService.getActiveWorkPeriod())
                .thenReturn(java.util.Optional.of(new ActiveWorkPeriodDto(2026, 11, 42L, null)));

        mockMvc.perform(get("/api/v1/field-readings/active-period"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workYear").value(2026))
                .andExpect(jsonPath("$.workMonth").value(11))
                .andExpect(jsonPath("$.sourceUploadId").value(42));
    }

    @Test
    void returnsNoContentWhenNoPeriodHasBeenActivated() throws Exception {
        when(fieldReadingService.getActiveWorkPeriod()).thenReturn(java.util.Optional.empty());

        mockMvc.perform(get("/api/v1/field-readings/active-period"))
                .andExpect(status().isNoContent());
    }

    @Test
    void submitsWorkerPhotosAndOptionalFields() throws Exception {
        FieldReadingDto workItem = new FieldReadingDto(
                8L, 27L, "consumer-1", "DV047", 12L, "A01", "Area One", "Z001",
                2026, 9, 2026, 10,
                null, new BigDecimal("123.4"), null, null, null, true,
                FieldReadingStatus.SYNCED, "worker-1", null, null
        );
        when(submissionService.submit(eq(8L), eq(new BigDecimal("123.4")), eq("remark"),
                any(), eq(null))).thenReturn(workItem);

        mockMvc.perform(multipart("/api/v1/field-readings/8/submission")
                        .file(new MockMultipartFile("photos", "meter.jpg", "image/jpeg", new byte[]{1, 2}))
                        .param("reading", "123.4")
                        .param("remark", "remark"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SYNCED"));

        verify(submissionService).submit(eq(8L), eq(new BigDecimal("123.4")), eq("remark"),
                any(), eq(null));
    }

    @Test
    void returnsPagedFieldReadingsFilteredByStatus() throws Exception {
        when(fieldReadingService.getFieldReadings(0, 25, "PENDING", null, null, null, null, null, null)).thenReturn(
                new FieldReadingPage(List.of(), 0, 25, 0, 0)
        );

        mockMvc.perform(get("/api/v1/field-readings")
                        .param("page", "0")
                        .param("size", "25")
                        .param("status", "PENDING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.totalElements").value(0));

        verify(fieldReadingService).getFieldReadings(0, 25, "PENDING", null, null, null, null, null, null);
    }

    @Test
    void passesLocationAndWorkMonthFilters() throws Exception {
        when(fieldReadingService.getFieldReadings(0, 50, null, "DV047", 12L, 34L, 2026, 10, "CKN"))
                .thenReturn(new FieldReadingPage(List.of(), 0, 50, 0, 0));

        mockMvc.perform(get("/api/v1/field-readings")
                        .param("divisionCode", "DV047")
                        .param("areaId", "12")
                        .param("zoneId", "34")
                        .param("workYear", "2026")
                        .param("workMonth", "10")
                        .param("search", "CKN"))
                .andExpect(status().isOk());

        verify(fieldReadingService).getFieldReadings(0, 50, null, "DV047", 12L, 34L, 2026, 10, "CKN");
    }

    @Test
    void returnsFieldReadingReviewDetails() throws Exception {
        when(fieldReadingService.getFieldReading(8L)).thenReturn(
                new FieldReadingDto(
                        8L, 27L, "consumer-1", "DV047", 12L, "A01", "Area One", "Z001",
                        2026, 9, 2026, 10,
                        null, null, null, null, null, true,
                        FieldReadingStatus.UPLOADED, "worker-1", null, null
                )
        );

        mockMvc.perform(get("/api/v1/field-readings/8"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.consumerNo").value("consumer-1"))
                .andExpect(jsonPath("$.photoAvailable").value(true))
                .andExpect(jsonPath("$.status").value("UPLOADED"))
                .andExpect(jsonPath("$.expectedReading").doesNotExist());

        verify(fieldReadingService).getFieldReading(8L);
    }

    @Test
    void returnsManagerReviewAndWorkItem() throws Exception {
        FieldReadingDto workItem = new FieldReadingDto(
                8L, 27L, "consumer-1", "DV047", 12L, "A01", "Area One", "Z001",
                2026, 9, 2026, 10,
                null, null, null, null, null, false,
                FieldReadingStatus.PENDING, null, null, null
        );
        when(managerReviewService.getReview(8L)).thenReturn(
                new FieldReadingManagerReviewDto(workItem, new BigDecimal("120.500"), "verified", true, "manager", null)
        );

        mockMvc.perform(get("/api/v1/field-readings/8/manager-review"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workItem.consumerNo").value("consumer-1"))
                .andExpect(jsonPath("$.managerReading").value(120.5))
                .andExpect(jsonPath("$.managerRemark").value("verified"))
                .andExpect(jsonPath("$.photoAvailable").value(true));
    }

    @Test
    void savesManagerReviewFromMultipartRequest() throws Exception {
        MockMultipartFile photo = new MockMultipartFile("photo", "meter.jpg", "image/jpeg", new byte[]{1, 2, 3});
        FieldReadingDto workItem = new FieldReadingDto(
                8L, 27L, "consumer-1", "DV047", 12L, "A01", "Area One", "Z001",
                2026, 9, 2026, 10,
                null, null, null, null, null, false,
                FieldReadingStatus.PENDING, null, null, null
        );
        when(managerReviewService.saveReview(
                eq(8L), eq(new BigDecimal("120.500")), eq("verified"), any(), eq("manager")
        )).thenReturn(new FieldReadingManagerReviewDto(workItem, new BigDecimal("120.500"), "verified", true, "manager", null));

        mockMvc.perform(multipart("/api/v1/field-readings/8/manager-review")
                        .file(photo)
                        .param("reading", "120.500")
                        .param("remark", "verified")
                        .principal(() -> "manager")
                        .with(request -> {
                            request.setMethod("PUT");
                            return request;
                        }))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.managerReading").value(120.5))
                .andExpect(jsonPath("$.photoAvailable").value(true));

        verify(managerReviewService).saveReview(eq(8L), eq(new BigDecimal("120.500")), eq("verified"), any(), eq("manager"));
    }
}
