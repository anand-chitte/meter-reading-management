import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import WorkspaceLayout from '../components/WorkspaceLayout'
import {
  fetchAreas,
  fetchDivisions,
  fetchMonthlyMeterData,
  fetchMonthlyUploads,
} from '../services/organizationApi'
import type {
  Area,
  Division,
  MonthlyMeterDataPage as MeterDataPageResult,
  MonthlyUploadSummary,
} from '../types/organization'
import { getErrorMessage } from '../utils/errors'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function displayValue(value: string | number | null | undefined) {
  return value === null || value === undefined || value === '' ? '—' : value
}

function MonthlyMeterDataPage() {
  const [divisions, setDivisions] = useState<Division[]>([])
  const [selectedDivisionCode, setSelectedDivisionCode] = useState('')
  const [areas, setAreas] = useState<Area[]>([])
  const [selectedAreaId, setSelectedAreaId] = useState<number | null>(null)
  const [uploads, setUploads] = useState<MonthlyUploadSummary[]>([])
  const [selectedPeriod, setSelectedPeriod] = useState('')
  const [meterData, setMeterData] = useState<MeterDataPageResult | null>(null)
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(50)
  const [error, setError] = useState('')
  const [loadingUploads, setLoadingUploads] = useState(true)
  const [loadingAreas, setLoadingAreas] = useState(false)
  const [loadingData, setLoadingData] = useState(false)

  useEffect(() => {
    void Promise.all([fetchDivisions(), fetchMonthlyUploads()])
      .then(([divisionItems, uploadItems]) => {
        setDivisions(divisionItems)
        setUploads(uploadItems)
        if (divisionItems.length > 0) {
          setLoadingAreas(true)
          setSelectedDivisionCode(divisionItems[0].divisionCode)
        }
      })
      .catch((requestError: unknown) => {
        setError(getErrorMessage(requestError))
      })
      .finally(() => setLoadingUploads(false))
  }, [])

  useEffect(() => {
    if (!selectedDivisionCode) return
    let active = true
    void fetchAreas(selectedDivisionCode)
      .then((items) => {
        if (!active) return
        setAreas(items)
        setSelectedAreaId(items[0]?.areaId ?? null)
        setSelectedPeriod('')
        setPage(0)
        setLoadingData(uploads.some((upload) => upload.areaId === items[0]?.areaId))
      })
      .catch((requestError: unknown) => {
        if (active) {
          setAreas([])
          setSelectedAreaId(null)
          setMeterData(null)
          setError(getErrorMessage(requestError))
        }
      })
      .finally(() => {
        if (active) setLoadingAreas(false)
      })
    return () => {
      active = false
    }
  }, [selectedDivisionCode, uploads])

  const periods = uploads
    .filter((upload) => upload.areaId === selectedAreaId)
    .map((upload) => ({ value: `${upload.year}-${upload.month}`, year: upload.year, month: upload.month }))
    .filter((period, index, all) => all.findIndex((candidate) => candidate.value === period.value) === index)
    .sort((left, right) => right.year - left.year || right.month - left.month)
  const activePeriod = periods.find((period) => period.value === selectedPeriod) ?? periods[0]
  const selectedUpload = uploads.find((upload) =>
    upload.areaId === selectedAreaId
    && activePeriod
    && upload.year === activePeriod.year
    && upload.month === activePeriod.month,
  )

  useEffect(() => {
    if (!selectedUpload) return
    let active = true
    void fetchMonthlyMeterData(selectedUpload.uploadId, page, size)
      .then((data) => {
        if (active) setMeterData(data)
      })
      .catch((requestError: unknown) => {
        if (active) {
          setMeterData(null)
          setError(getErrorMessage(requestError))
        }
      })
      .finally(() => {
        if (active) setLoadingData(false)
      })
    return () => {
      active = false
    }
  }, [selectedUpload, page, size])

  return (
    <WorkspaceLayout onError={setError}>
      <div className="page-heading">
        <div>
          <span className="eyebrow">METER DATA</span>
          <h1>Monthly meter data</h1>
          <p>Browse records imported from monthly Excel workbooks.</p>
        </div>
        <div className="summary-card">
          <span className="summary-icon">▤</span>
          <span>
            <strong>{selectedUpload?.recordCount.toLocaleString() ?? '—'}</strong>
            <small>records in selected upload</small>
          </span>
        </div>
      </div>

      {error && <div className="notice-error workspace-notice" role="alert">{error}</div>}

      <section className="card meter-data-selector">
        <label className="field meter-upload-select">
          <span>Division</span>
          <select
            value={selectedDivisionCode}
            onChange={(event) => {
              setSelectedDivisionCode(event.target.value)
              setAreas([])
              setSelectedAreaId(null)
              setSelectedPeriod('')
              setMeterData(null)
              setPage(0)
              setLoadingAreas(true)
              setLoadingData(false)
              setError('')
            }}
            disabled={loadingUploads || divisions.length === 0}
          >
            {loadingUploads && <option value="">Loading divisions…</option>}
            {!loadingUploads && divisions.length === 0 && <option value="">No divisions available</option>}
            {divisions.map((division) => (
              <option key={division.divisionCode} value={division.divisionCode}>
                {division.divisionName} ({division.divisionCode})
              </option>
            ))}
          </select>
        </label>
        <label className="field meter-upload-select">
          <span>Area</span>
          <select
            value={selectedAreaId ?? ''}
            onChange={(event) => {
              const areaId = event.target.value ? Number(event.target.value) : null
              setSelectedAreaId(areaId)
              setSelectedPeriod('')
              setMeterData(null)
              setPage(0)
              setLoadingData(Boolean(areaId && uploads.some((upload) => upload.areaId === areaId)))
              setError('')
            }}
            disabled={loadingAreas || areas.length === 0}
          >
            {loadingAreas && <option value="">Loading areas…</option>}
            {!loadingAreas && areas.length === 0 && <option value="">No areas available</option>}
            {areas.map((area) => (
              <option key={area.areaId} value={area.areaId}>
                {area.areaName} ({area.areaCode})
              </option>
            ))}
          </select>
        </label>
        <label className="field meter-upload-select">
          <span>Billing month</span>
          <select
            value={activePeriod?.value ?? ''}
            onChange={(event) => {
              setSelectedPeriod(event.target.value)
              setMeterData(null)
              setPage(0)
              setLoadingData(Boolean(event.target.value))
              setError('')
            }}
            disabled={loadingAreas || periods.length === 0}
          >
            {loadingAreas && <option value="">Loading billing periods…</option>}
            {!loadingAreas && periods.length === 0 && <option value="">No monthly data available</option>}
            {periods.map((period) => (
              <option key={period.value} value={period.value}>
                {MONTHS[period.month - 1] ?? period.month} {period.year}
              </option>
            ))}
          </select>
        </label>
        {selectedUpload && (
          <div className="meter-upload-meta">
            <span><small>Division / area</small><strong>{selectedUpload.divisionCode} / {selectedUpload.areaCode}</strong></span>
            <span><small>Workflow status</small><strong>{selectedUpload.status}</strong></span>
            <span><small>Uploaded by</small><strong>{displayValue(selectedUpload.uploadedBy)}</strong></span>
            <span><small>Uploaded at</small><strong>{new Date(selectedUpload.uploadedAt).toLocaleString()}</strong></span>
            <Link className="button button-secondary" to={`/monthly-uploads/${selectedUpload.uploadId}/review`}>
              Review duplicate consumers
            </Link>
          </div>
        )}
      </section>

      <section className="card meter-data-card">
        <div className="card-heading meter-data-heading">
          <div>
            <h2>Meter readings</h2>
            <p>{selectedUpload?.fileName ?? 'Select an upload to view its records'}</p>
          </div>
          <label className="field page-size-select">
            <span>Rows per page</span>
            <select
              value={size}
              onChange={(event) => {
                setSize(Number(event.target.value))
                setPage(0)
                setLoadingData(true)
                setError('')
              }}
              disabled={!selectedUpload}
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </label>
        </div>

        {loadingData ? (
          <div className="empty-state">Loading meter readings…</div>
        ) : !selectedAreaId ? (
          <div className="empty-state">
            <span className="empty-icon">▤</span>
            <strong>No area selected</strong>
            <span>Select a division and area to view billing months.</span>
          </div>
        ) : !selectedUpload ? (
          <div className="empty-state">
            <span className="empty-icon">▤</span>
            <strong>No monthly data for this area</strong>
            <span>Upload a workbook for this area to browse its meter data.</span>
          </div>
        ) : meterData && meterData.content.length === 0 ? (
          <div className="empty-state">This upload has no meter records.</div>
        ) : meterData && (
          <div className="table-wrap meter-data-table-wrap">
            <table className="meter-data-table">
              <thead>
                <tr>
                  <th>CONSUMER NO.</th>
                  <th>ZONE</th>
                  <th>PLOT NO.</th>
                  <th>METER SERIAL</th>
                  <th>PREVIOUS READING</th>
                  <th>PREVIOUS DATE</th>
                  <th>CURRENT READING</th>
                  <th>READING DATE</th>
                  <th>METER SIZE</th>
                  <th>STATUS</th>
                  <th>STATUS TYPE</th>
                  <th>REMARK</th>
                </tr>
              </thead>
              <tbody>{meterData.content.map((record) => (
                <tr key={record.id}>
                  <td><strong>{record.consumerNo}</strong></td>
                  <td>{displayValue(record.zoneCode)}</td>
                  <td>{displayValue(record.plotNo)}</td>
                  <td>{displayValue(record.meterSerial)}</td>
                  <td>{displayValue(record.previousReading)}</td>
                  <td>{displayValue(record.previousDate)}</td>
                  <td>{displayValue(record.excelCurrentReading)}</td>
                  <td>{displayValue(record.excelReadingDate)}</td>
                  <td>{displayValue(record.meterSize)}</td>
                  <td>{displayValue(record.meterStatus)}</td>
                  <td>{displayValue(record.meterStatusType)}</td>
                  <td className="meter-remark">{displayValue(record.remark)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}

        {meterData && meterData.totalElements > 0 && (
          <div className="meter-data-pagination">
            <span>
              Showing {page * size + 1}–{Math.min((page + 1) * size, meterData.totalElements)} of {meterData.totalElements.toLocaleString()} records
            </span>
            <div className="pagination-actions">
              <button className="button button-secondary" type="button" disabled={page === 0 || loadingData} onClick={() => { setLoadingData(true); setError(''); setPage((current) => current - 1) }}>Previous</button>
              <span>Page {page + 1} of {Math.max(1, meterData.totalPages)}</span>
              <button className="button button-secondary" type="button" disabled={page + 1 >= meterData.totalPages || loadingData} onClick={() => { setLoadingData(true); setError(''); setPage((current) => current + 1) }}>Next</button>
            </div>
          </div>
        )}
      </section>
    </WorkspaceLayout>
  )
}

export default MonthlyMeterDataPage
