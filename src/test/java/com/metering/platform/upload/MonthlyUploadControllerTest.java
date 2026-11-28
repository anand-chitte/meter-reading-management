package com.metering.platform.upload;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class MonthlyUploadControllerTest {

    @Mock
    private MonthlyUploadService monthlyUploadService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new MonthlyUploadController(monthlyUploadService)).build();
    }

    @Test
    void acceptsOneExcelFileAndReturnsUploadSummary() throws Exception {
        when(monthlyUploadService.uploadFiles(anyList(), eq("test-user")))
                .thenReturn(List.of(new MonthlyUploadResult(1L, 12L, 2026, 8, "1229-1.xlsx", 4)));

        mockMvc.perform(multipart("/api/v1/monthly-uploads")
                        .file(excelFile("1229-1.xlsx"))
                        .principal(() -> "test-user"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$[0].uploadId").value(1))
                .andExpect(jsonPath("$[0].areaId").value(12))
                .andExpect(jsonPath("$[0].year").value(2026))
                .andExpect(jsonPath("$[0].month").value(8))
                .andExpect(jsonPath("$[0].recordCount").value(4));

        verify(monthlyUploadService).uploadFiles(anyList(), eq("test-user"));
    }

    @Test
    void acceptsMultipleExcelFilesInOneRequest() throws Exception {
        when(monthlyUploadService.uploadFiles(anyList(), eq("test-user")))
                .thenReturn(List.of(
                        new MonthlyUploadResult(1L, 12L, 2026, 8, "first.xlsx", 4),
                        new MonthlyUploadResult(2L, 13L, 2026, 8, "second.xlsx", 3)
                ));

        mockMvc.perform(multipart("/api/v1/monthly-uploads")
                        .file(excelFile("first.xlsx"))
                        .file(excelFile("second.xlsx"))
                        .principal(() -> "test-user"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.length()").value(2));

        verify(monthlyUploadService).uploadFiles(anyList(), eq("test-user"));
    }

    @Test
    void returnsMonthlyUploadHistory() throws Exception {
        when(monthlyUploadService.getUploadSummaries()).thenReturn(List.of(
                new MonthlyUploadSummary(3L, 12L, "DV047", "1229", 2026, 8,
                        "1229-1.xlsx", "UPLOADED", "test-user", null, 2)
        ));

        mockMvc.perform(get("/api/v1/monthly-uploads"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].uploadId").value(3))
                .andExpect(jsonPath("$[0].divisionCode").value("DV047"))
                .andExpect(jsonPath("$[0].status").value("UPLOADED"))
                .andExpect(jsonPath("$[0].recordCount").value(2));
    }

    @Test
    void returnsMeterDataPageForUpload() throws Exception {
        when(monthlyUploadService.getMeterData(3L, 0, 50)).thenReturn(
                new MonthlyMeterDataPage(
                        List.of(new MonthlyMeterDataDto(
                                8L, "consumer-1", "Consumer One", "Z001", "plot-1", "meter-1",
                                null, null, null, null, null, "Working", "Normal", null, null
                        )),
                        0, 50, 1, 1
                )
        );

        mockMvc.perform(get("/api/v1/monthly-uploads/3/data"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].consumerNo").value("consumer-1"))
                .andExpect(jsonPath("$.content[0].consumerName").value("Consumer One"))
                .andExpect(jsonPath("$.content[0].zoneCode").value("Z001"))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.page").value(0));

        verify(monthlyUploadService).getMeterData(3L, 0, 50);
    }

    @Test
    void returnsDuplicateConsumerGroups() throws Exception {
        when(monthlyUploadService.getDuplicateGroups(3L)).thenReturn(List.of(
                new MonthlyDuplicateGroup(
                        "consumer-1",
                        List.of(new MonthlyMeterDataDto(
                                8L, "consumer-1", "Consumer One", "Z001", "plot-1", "meter-1",
                                null, null, null, null, null, "Working", "Normal", null, null
                        ))
                )
        ));

        mockMvc.perform(get("/api/v1/monthly-uploads/3/duplicates"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].consumerNo").value("consumer-1"))
                .andExpect(jsonPath("$[0].rows[0].selectedForFieldWork").doesNotExist());

        verify(monthlyUploadService).getDuplicateGroups(3L);
    }

    @Test
    void savesSelectedRowForDuplicateConsumer() throws Exception {
        when(monthlyUploadService.selectDuplicateRow(
                org.mockito.ArgumentMatchers.eq(3L),
                org.mockito.ArgumentMatchers.any(DuplicateSelectionRequest.class)
        )).thenReturn(new MonthlyDuplicateGroup("consumer-1", List.of()));

        mockMvc.perform(put("/api/v1/monthly-uploads/3/duplicate-selection")
                        .contentType("application/json")
                        .content("""
                                {"consumerNo":"consumer-1","selectedRowId":8}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.consumerNo").value("consumer-1"));

        verify(monthlyUploadService).selectDuplicateRow(
                org.mockito.ArgumentMatchers.eq(3L),
                org.mockito.ArgumentMatchers.any(DuplicateSelectionRequest.class)
        );
    }

    @Test
    void returnsFinalizationPreview() throws Exception {
        when(monthlyUploadService.getFinalizationPreview(3L)).thenReturn(
                new MonthlyFinalizePreview(
                        3L, "UPLOADED", "DV047", "A01",
                        2026, 9, 2026, 10,
                        3, 2, 1, 0, 0, true,
                        List.of(new MonthlyFinalizePreview.ZoneWorkSummary(7L, "Z001", 2))
                )
        );

        mockMvc.perform(get("/api/v1/monthly-uploads/3/finalization-preview"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workYear").value(2026))
                .andExpect(jsonPath("$.workMonth").value(10))
                .andExpect(jsonPath("$.canFinalize").value(true))
                .andExpect(jsonPath("$.includedZones[0].zoneCode").value("Z001"));

        verify(monthlyUploadService).getFinalizationPreview(3L);
    }

    @Test
    void finalizesMonthlyUpload() throws Exception {
        when(monthlyUploadService.finalizeUpload(3L)).thenReturn(
                new MonthlyFinalizationResult(
                        3L, "FINAL", 2026, 10, 2,
                        List.of(new MonthlyFinalizePreview.ZoneWorkSummary(7L, "Z001", 2))
                )
        );

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/v1/monthly-uploads/3/finalize"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FINAL"))
                .andExpect(jsonPath("$.fieldReadingCount").value(2))
                .andExpect(jsonPath("$.includedZones[0].zoneCode").value("Z001"));

        verify(monthlyUploadService).finalizeUpload(3L);
    }

    private MockMultipartFile excelFile(String fileName) {
        return new MockMultipartFile(
                "files",
                fileName,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                new byte[]{1}
        );
    }
}
