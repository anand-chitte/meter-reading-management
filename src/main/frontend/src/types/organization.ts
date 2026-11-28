export type Division = {
  divisionCode: string
  divisionName: string
}

export type Area = {
  areaId: number
  divisionCode: string
  areaCode: string
  areaName: string
}

export type Zone = {
  id: number
  areaId: number
  zoneCode: string
  zoneName: string | null
}

export type MonthlyUploadResult = {
  uploadId: number
  areaId: number
  year: number
  month: number
  fileName: string
  recordCount: number
}

export type MonthlyUploadSummary = {
  uploadId: number
  areaId: number
  divisionCode: string
  areaCode: string
  year: number
  month: number
  fileName: string
  status: string
  uploadedBy: string | null
  uploadedAt: string
  recordCount: number
}

export type MonthlyMeterData = {
  id: number
  consumerNo: string
  consumerName: string | null
  zoneCode: string | null
  plotNo: string | null
  meterSerial: string | null
  previousReading: number | null
  previousDate: string | null
  excelCurrentReading: number | null
  excelReadingDate: string | null
  meterSize: string | null
  meterStatus: string | null
  meterStatusType: string | null
  remark: string | null
  selectedForFieldWork: boolean | null
}

export type MonthlyDuplicateGroup = {
  consumerNo: string
  rows: MonthlyMeterData[]
}

export type MonthlyFinalizePreview = {
  uploadId: number
  uploadStatus: string
  divisionCode: string
  areaCode: string
  sourceYear: number
  sourceMonth: number
  workYear: number
  workMonth: number
  totalRows: number
  includedRows: number
  ignoredDuplicateRows: number
  unresolvedDuplicateGroups: number
  rowsWithoutZone: number
  canFinalize: boolean
  includedZones: { zoneId: number; zoneCode: string; consumerCount: number }[]
}

export type MonthlyFinalizationResult = {
  uploadId: number
  status: string
  workYear: number
  workMonth: number
  fieldReadingCount: number
  includedZones: { zoneId: number; zoneCode: string; consumerCount: number }[]
}

export type ActiveWorkPeriod = {
  workYear: number
  workMonth: number
  sourceUploadId: number | null
  activatedAt: string | null
}

export type MonthlyMeterDataPage = {
  content: MonthlyMeterData[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export type FieldReadingStatus = 'PENDING' | 'UPLOADED' | 'SYNCED' | 'FAILED'

export type FieldReading = {
  id: number
  monthlyMeterDataId: number
  consumerNo: string
  consumerName: string | null
  plotNo: string | null
  divisionCode: string
  areaId: number
  areaCode: string
  areaName: string | null
  zoneCode: string
  sourceYear: number
  sourceMonth: number
  workYear: number
  workMonth: number
  previousReading: number | null
  reading: number | null
  readingDate: string | null
  ocrReading: number | null
  ocrConfidence: number | null
  photoAvailable: boolean
  status: FieldReadingStatus
  capturedBy: string | null
  capturedAt: string | null
  syncedAt: string | null
}

export type FieldReadingManagerReview = {
  workItem: FieldReading
  managerReading: number | null
  managerRemark: string | null
  photoAvailable: boolean
  reviewedBy: string | null
  reviewedAt: string | null
}

export type FieldReadingPage = {
  content: FieldReading[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export type FieldReadingPeriod = {
  year: number
  month: number
}

export type FieldReadingLocationOption = {
  divisionCode: string
  divisionName: string
  areaId: number
  areaCode: string
  areaName: string
  zoneId: number
  zoneCode: string
  zoneName: string | null
}
