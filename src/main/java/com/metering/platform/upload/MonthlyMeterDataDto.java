package com.metering.platform.upload;

import java.math.BigDecimal;
import java.time.LocalDate;

public record MonthlyMeterDataDto(
        Long id,
        String consumerNo,
        String consumerName,
        String zoneCode,
        String plotNo,
        String meterSerial,
        BigDecimal previousReading,
        LocalDate previousDate,
        BigDecimal excelCurrentReading,
        LocalDate excelReadingDate,
        String meterSize,
        String meterStatus,
        String meterStatusType,
        String remark,
        Boolean selectedForFieldWork
) {
    public static MonthlyMeterDataDto from(MonthlyMeterData data) {
        return new MonthlyMeterDataDto(
                data.getId(),
                data.getConsumerNo(),
                data.getConsumerName(),
                data.getZone() == null ? null : data.getZone().getZoneCode(),
                data.getPlotNo(),
                data.getMeterSerial(),
                data.getPreviousReading(),
                data.getPreviousDate(),
                data.getExcelCurrentReading(),
                data.getExcelReadingDate(),
                data.getMeterSize(),
                data.getMeterStatus(),
                data.getMeterStatusType(),
                data.getRemark(),
                data.getSelectedForFieldWork()
        );
    }
}
