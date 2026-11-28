package com.metering.platform.fieldreading;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.YearMonth;

public record FieldReadingDto(
        Long id,
        Long monthlyMeterDataId,
        String consumerNo,
        String consumerName,
        String divisionCode,
        Long areaId,
        String areaCode,
        String areaName,
        String zoneCode,
        Integer sourceYear,
        Integer sourceMonth,
        Integer workYear,
        Integer workMonth,
        BigDecimal previousReading,
        BigDecimal reading,
        LocalDateTime readingDate,
        BigDecimal ocrReading,
        BigDecimal ocrConfidence,
        boolean photoAvailable,
        FieldReadingStatus status,
        String capturedBy,
        LocalDateTime capturedAt,
        LocalDateTime syncedAt,
        String remark,
        int photoCount,
        String plotNo
) {
    public FieldReadingDto(
            Long id,
            Long monthlyMeterDataId,
            String consumerNo,
            String divisionCode,
            Long areaId,
            String areaCode,
            String areaName,
            String zoneCode,
            Integer sourceYear,
            Integer sourceMonth,
            Integer workYear,
            Integer workMonth,
            BigDecimal previousReading,
            BigDecimal reading,
            LocalDateTime readingDate,
            BigDecimal ocrReading,
            BigDecimal ocrConfidence,
            boolean photoAvailable,
            FieldReadingStatus status,
            String capturedBy,
            LocalDateTime capturedAt,
            LocalDateTime syncedAt
    ) {
        this(id, monthlyMeterDataId, consumerNo, null, divisionCode, areaId, areaCode, areaName, zoneCode,
                sourceYear, sourceMonth, workYear, workMonth, previousReading, reading,
                readingDate, ocrReading, ocrConfidence, photoAvailable, status, capturedBy, capturedAt,
                syncedAt, null, photoAvailable ? 1 : 0, null);
    }

    public FieldReadingDto(
            Long id,
            Long monthlyMeterDataId,
            String consumerNo,
            String consumerName,
            String divisionCode,
            Long areaId,
            String areaCode,
            String areaName,
            String zoneCode,
            Integer sourceYear,
            Integer sourceMonth,
            Integer workYear,
            Integer workMonth,
            BigDecimal previousReading,
            BigDecimal reading,
            LocalDateTime readingDate,
            BigDecimal ocrReading,
            BigDecimal ocrConfidence,
            boolean photoAvailable,
            FieldReadingStatus status,
            String capturedBy,
            LocalDateTime capturedAt,
            LocalDateTime syncedAt
    ) {
        this(id, monthlyMeterDataId, consumerNo, consumerName, divisionCode, areaId, areaCode, areaName, zoneCode,
                sourceYear, sourceMonth, workYear, workMonth, previousReading, reading,
                readingDate, ocrReading, ocrConfidence, photoAvailable, status, capturedBy, capturedAt,
                syncedAt, null, photoAvailable ? 1 : 0, null);
    }

    public static FieldReadingDto from(FieldReading fieldReading) {
        var monthlyData = fieldReading.getMonthlyMeterData();
        var upload = monthlyData.getMonthlyUpload();
        YearMonth workPeriod = YearMonth.of(upload.getYear(), upload.getMonth()).plusMonths(1);
        return new FieldReadingDto(
                fieldReading.getId(),
                monthlyData.getId(),
                monthlyData.getConsumerNo(),
                monthlyData.getConsumerName(),
                upload.getArea().getDivision().getDivisionCode(),
                upload.getArea().getId(),
                upload.getArea().getAreaCode(),
                upload.getArea().getAreaName(),
                fieldReading.getZone().getZoneCode(),
                upload.getYear(),
                upload.getMonth(),
                workPeriod.getYear(),
                workPeriod.getMonthValue(),
                monthlyData.getExcelCurrentReading(),
                fieldReading.getReading(),
                fieldReading.getReadingDate(),
                fieldReading.getOcrReading(),
                fieldReading.getOcrConfidence(),
                fieldReading.getPhotoObjectKey() != null && !fieldReading.getPhotoObjectKey().isBlank(),
                fieldReading.getStatus(),
                fieldReading.getCapturedBy(),
                fieldReading.getCapturedAt(),
                fieldReading.getSyncedAt(),
                fieldReading.getRemark(),
                Math.max(fieldReading.getPhotoObjectKeys().size(),
                        fieldReading.getPhotoObjectKey() == null ? 0 : 1),
                monthlyData.getPlotNo()
        );
    }
}
