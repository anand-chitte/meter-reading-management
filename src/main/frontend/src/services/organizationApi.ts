import { api } from '../lib/api'
import type {
  Area,
  Division,
  FieldReadingLocationOption,
  FieldReadingManagerReview,
  FieldReadingPage,
  FieldReadingPeriod,
  FieldReading,
  MonthlyDuplicateGroup,
  MonthlyFinalizePreview,
  MonthlyFinalizationResult,
  MonthlyMeterDataPage,
  MonthlyUploadResult,
  MonthlyUploadSummary,
  ActiveWorkPeriod,
  Zone,
} from '../types/organization'

export async function fetchDivisions() {
  const response = await api.get<Division[]>('/v1/divisions')
  return response.data
}

export async function createDivision(division: Division) {
  await api.post('/v1/divisions', division)
}

export async function updateDivision(divisionCode: string, division: Division) {
  await api.put(`/v1/divisions/${encodeURIComponent(divisionCode)}`, division)
}

export async function fetchAreas(divisionCode: string) {
  const response = await api.get<Area[]>(`/v1/areas/division/${encodeURIComponent(divisionCode)}`)
  return response.data
}

export async function createArea(area: Omit<Area, 'areaId'>) {
  await api.post('/v1/areas', area)
}

export async function updateArea(divisionCode: string, areaCode: string, area: Omit<Area, 'areaId'>) {
  await api.put(`/v1/areas/${encodeURIComponent(divisionCode)}/${encodeURIComponent(areaCode)}`, area)
}

export async function fetchZones(areaId: number) {
  const response = await api.get<Zone[]>(`/v1/zones/area/${areaId}`)
  return response.data
}

export async function createZone(zone: Omit<Zone, 'id'>) {
  await api.post('/v1/zones', zone)
}

export async function updateZone(id: number, zone: Omit<Zone, 'id'>) {
  await api.put(`/v1/zones/${id}`, zone)
}

export async function uploadMonthlyFiles(files: File[]) {
  const formData = new FormData()
  files.forEach((file) => formData.append('files', file))
  const response = await api.post<MonthlyUploadResult[]>('/v1/monthly-uploads', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data
}

export async function fetchMonthlyUploads() {
  const response = await api.get<MonthlyUploadSummary[]>('/v1/monthly-uploads')
  return response.data
}

export async function fetchMonthlyMeterData(uploadId: number, page: number, size: number) {
  const response = await api.get<MonthlyMeterDataPage>(`/v1/monthly-uploads/${uploadId}/data`, {
    params: { page, size },
  })
  return response.data
}

export async function fetchMonthlyDuplicateGroups(uploadId: number) {
  const response = await api.get<MonthlyDuplicateGroup[]>(`/v1/monthly-uploads/${uploadId}/duplicates`)
  return response.data
}

export async function selectMonthlyDuplicateRow(uploadId: number, consumerNo: string, selectedRowId: number) {
  const response = await api.put<MonthlyDuplicateGroup>(
    `/v1/monthly-uploads/${uploadId}/duplicate-selection`,
    { consumerNo, selectedRowId },
  )
  return response.data
}

export async function fetchMonthlyFinalizationPreview(uploadId: number) {
  const response = await api.get<MonthlyFinalizePreview>(
    `/v1/monthly-uploads/${uploadId}/finalization-preview`,
  )
  return response.data
}

export async function finalizeMonthlyUpload(uploadId: number) {
  const response = await api.post<MonthlyFinalizationResult>(
    `/v1/monthly-uploads/${uploadId}/finalize`,
  )
  return response.data
}

export async function fetchActiveWorkPeriod(): Promise<ActiveWorkPeriod | null> {
  const response = await api.get<ActiveWorkPeriod | null>('/v1/field-readings/active-period')
  return response.data ?? null
}

export async function fetchFieldReadings(
  page: number,
  size: number,
  filters: {
    status?: string
    divisionCode?: string
    areaId?: number
    zoneId?: number
    workYear?: number
    workMonth?: number
    search?: string
  } = {},
) {
  const response = await api.get<FieldReadingPage>('/v1/field-readings', {
    params: { page, size, ...filters },
  })
  return response.data
}

export async function fetchFieldReadingWorkPeriods() {
  const response = await api.get<FieldReadingPeriod[]>('/v1/field-readings/work-periods')
  return response.data
}

export async function fetchFieldReadingLocations() {
  const response = await api.get<FieldReadingLocationOption[]>('/v1/field-readings/locations')
  return response.data
}

export async function fetchFieldReading(id: number) {
  const response = await api.get<FieldReading>(`/v1/field-readings/${id}`)
  return response.data
}

export async function fetchFieldReadingPhoto(id: number) {
  const response = await api.get<Blob>(`/v1/field-readings/${id}/photo`, {
    responseType: 'blob',
  })
  return response.data
}

export async function fetchFieldReadingManagerReview(id: number) {
  const response = await api.get<FieldReadingManagerReview>(`/v1/field-readings/${id}/manager-review`)
  return response.data
}

export async function fetchFieldReadingManagerReviewPhoto(id: number) {
  const response = await api.get<Blob>(`/v1/field-readings/${id}/manager-review/photo`, {
    responseType: 'blob',
  })
  return response.data
}

export async function saveFieldReadingManagerReview(
  id: number,
  reading: string,
  remark: string,
  photo: File,
) {
  const formData = new FormData()
  formData.append('reading', reading)
  formData.append('remark', remark)
  formData.append('photo', photo)
  const response = await api.put<FieldReadingManagerReview>(`/v1/field-readings/${id}/manager-review`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data
}
