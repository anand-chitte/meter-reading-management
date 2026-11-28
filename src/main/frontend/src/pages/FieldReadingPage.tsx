import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import WorkspaceLayout from '../components/WorkspaceLayout'
import {
  fetchFieldReadingLocations,
  fetchFieldReadingWorkPeriods,
  fetchFieldReadings,
} from '../services/organizationApi'
import type {
  FieldReadingLocationOption,
  FieldReadingPage as FieldReadingPageResult,
  FieldReadingPeriod,
  FieldReadingStatus,
} from '../types/organization'
import { getErrorMessage } from '../utils/errors'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const STATUSES: { value: FieldReadingStatus | ''; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'UPLOADED', label: 'Uploaded' },
  { value: 'SYNCED', label: 'Synced' },
  { value: 'FAILED', label: 'Failed' },
]

type FieldReadingQueueState = {
  filters: {
    status?: FieldReadingStatus
    divisionCode?: string
    areaId?: number
    zoneId?: number
    workYear?: number
    workMonth?: number
    search?: string
  }
  page: number
  size: number
}

type FieldReadingListLocationState = {
  fieldReadingListState?: FieldReadingQueueState
}

function displayValue(value: string | number | null | undefined) {
  return value === null || value === undefined || value === '' ? '—' : value
}

function dateTime(value: string | null) {
  return value ? new Date(value).toLocaleString() : '—'
}

function FieldReadingPage() {
  const location = useLocation()
  const restoredState = (location.state as FieldReadingListLocationState | null)?.fieldReadingListState
  const [readings, setReadings] = useState<FieldReadingPageResult | null>(null)
  const [status, setStatus] = useState<FieldReadingStatus | ''>(restoredState?.filters.status ?? '')
  const [search, setSearch] = useState(restoredState?.filters.search ?? '')
  const [locations, setLocations] = useState<FieldReadingLocationOption[]>([])
  const [periods, setPeriods] = useState<FieldReadingPeriod[]>([])
  const [divisionCode, setDivisionCode] = useState(restoredState?.filters.divisionCode ?? '')
  const [areaId, setAreaId] = useState(restoredState?.filters.areaId?.toString() ?? '')
  const [zoneId, setZoneId] = useState(restoredState?.filters.zoneId?.toString() ?? '')
  const [periodValue, setPeriodValue] = useState(
    restoredState?.filters.workYear && restoredState.filters.workMonth
      ? `${restoredState.filters.workYear}-${restoredState.filters.workMonth}`
      : '',
  )
  const [page, setPage] = useState(restoredState?.page ?? 0)
  const [size, setSize] = useState(restoredState?.size ?? 50)
  const [loading, setLoading] = useState(true)
  const [loadingFilters, setLoadingFilters] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void Promise.all([fetchFieldReadingLocations(), fetchFieldReadingWorkPeriods()])
      .then(([locationItems, workPeriods]) => {
        if (!active) return
        setLocations(locationItems)
        setPeriods(workPeriods)
      })
      .catch((requestError: unknown) => {
        if (active) setError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoadingFilters(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    const selectedPeriod = periods.find((item) => `${item.year}-${item.month}` === periodValue)
    void fetchFieldReadings(page, size, {
      ...(status ? { status } : {}),
      ...(divisionCode ? { divisionCode } : {}),
      ...(areaId ? { areaId: Number(areaId) } : {}),
      ...(zoneId ? { zoneId: Number(zoneId) } : {}),
      ...(selectedPeriod ? { workYear: selectedPeriod.year, workMonth: selectedPeriod.month } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
    })
      .then((result) => {
        if (active) setReadings(result)
      })
      .catch((requestError: unknown) => {
        if (active) {
          setReadings(null)
          setError(getErrorMessage(requestError))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [page, size, status, divisionCode, areaId, zoneId, periodValue, periods, search])

  const divisions = [...new Map(locations.map((location) => [
    location.divisionCode,
    { code: location.divisionCode, name: location.divisionName },
  ])).values()]
  const visibleAreas = [...new Map(locations
    .filter((location) => !divisionCode || location.divisionCode === divisionCode)
    .map((location) => [
      location.areaId,
      { id: location.areaId, code: location.areaCode, name: location.areaName },
    ])).values()]
  const visibleAreaIds = new Set(visibleAreas.map((area) => area.id))
  const visibleZones = [...new Map(locations
    .filter((location) => areaId
      ? location.areaId === Number(areaId)
      : visibleAreaIds.has(location.areaId))
    .map((location) => [
      location.zoneId,
      { id: location.zoneId, code: location.zoneCode, name: location.zoneName },
    ])).values()]
  const selectedPeriod = periods.find((item) => `${item.year}-${item.month}` === periodValue)
  const reviewFilters = {
    ...(status ? { status } : {}),
    ...(divisionCode ? { divisionCode } : {}),
    ...(areaId ? { areaId: Number(areaId) } : {}),
    ...(zoneId ? { zoneId: Number(zoneId) } : {}),
    ...(selectedPeriod ? { workYear: selectedPeriod.year, workMonth: selectedPeriod.month } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
  }
  const reviewState = (index: number) => readings ? {
    fieldReadingQueue: {
      ids: readings.content.map((record) => record.id),
      index,
      page,
      size,
      totalPages: readings.totalPages,
      filters: reviewFilters,
    },
  } : undefined

  return (
    <WorkspaceLayout onError={setError}>
      <div className="page-heading">
        <div>
          <span className="eyebrow">FIELD OPERATIONS</span>
          <h1>Field readings</h1>
          <p>View field work created from finalized monthly meter data and its reading status.</p>
        </div>
        <div className="summary-card">
          <span className="summary-icon">▤</span>
          <span>
            <strong>{readings?.totalElements.toLocaleString() ?? '—'}</strong>
            <small>field reading records</small>
          </span>
        </div>
      </div>

      {error && <div className="notice-error workspace-notice" role="alert">{error}</div>}

      <section className="card field-reading-filters">
        <label className="field field-reading-filter-search">
          <span>Search readings</span>
          <input
            type="search"
            value={search}
            placeholder="Consumer number, name, or plot"
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(0)
              setLoading(true)
              setError('')
            }}
          />
        </label>
        <label className="field meter-upload-select">
          <span>Division</span>
          <select
            value={divisionCode}
            onChange={(event) => {
              setDivisionCode(event.target.value)
              setAreaId('')
              setZoneId('')
              setPage(0)
              setLoading(true)
              setError('')
            }}
            disabled={loadingFilters}
          >
            <option value="">All divisions</option>
            {divisions.map((division) => (
              <option key={division.code} value={division.code}>
                {division.name} ({division.code})
              </option>
            ))}
          </select>
        </label>
        <label className="field meter-upload-select">
          <span>Area</span>
          <select
            value={areaId}
            onChange={(event) => {
              setAreaId(event.target.value)
              setZoneId('')
              setPage(0)
              setLoading(true)
              setError('')
            }}
            disabled={loadingFilters}
          >
            <option value="">All areas</option>
            {visibleAreas.map((area) => (
              <option key={area.id} value={area.id}>{area.name} ({area.code})</option>
            ))}
          </select>
        </label>
        <label className="field meter-upload-select">
          <span>Zone</span>
          <select
            value={zoneId}
            onChange={(event) => {
              setZoneId(event.target.value)
              setPage(0)
              setLoading(true)
              setError('')
            }}
            disabled={loadingFilters}
          >
            <option value="">All zones</option>
            {visibleZones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name || zone.code} ({zone.code})
              </option>
            ))}
          </select>
        </label>
        <label className="field meter-upload-select">
          <span>Work month</span>
          <select
            value={periodValue}
            onChange={(event) => {
              setPeriodValue(event.target.value)
              setPage(0)
              setLoading(true)
              setError('')
            }}
            disabled={loadingFilters}
          >
            <option value="">All months</option>
            {periods.map((item) => (
              <option key={`${item.year}-${item.month}`} value={`${item.year}-${item.month}`}>
                {MONTHS[item.month - 1] ?? item.month} {item.year}
              </option>
            ))}
          </select>
        </label>
        <label className="field meter-upload-select">
          <span>Reading status</span>
          <select
            value={status}
            onChange={(event) => {
              setLoading(true)
              setStatus(STATUSES.find((item) => item.value === event.target.value)?.value ?? '')
              setPage(0)
              setError('')
            }}
            disabled={loadingFilters}
          >
            {STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <label className="field page-size-select">
          <span>Rows per page</span>
          <select
            value={size}
            onChange={(event) => {
              setLoading(true)
              setSize(Number(event.target.value))
              setPage(0)
              setError('')
            }}
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </label>
      </section>

      <section className="card meter-data-card">
        <div className="card-heading">
          <div><h2>Field work queue</h2><p>Consumer numbers are sorted naturally: 1CKN, 2CKN, …, 10CKN.</p></div>
        </div>
        {loading ? (
          <div className="empty-state">Loading field readings…</div>
        ) : error && !readings ? (
          <div className="empty-state">Field readings could not be loaded.</div>
        ) : readings && readings.content.length === 0 ? (
          <div className="empty-state">
            <strong>No field readings found</strong>
            <span>Finalize a monthly upload to create field work.</span>
          </div>
        ) : readings && (
          <div className="table-wrap meter-data-table-wrap">
            <table className="field-reading-table">
              <thead>
                <tr>
                  <th>CONSUMER ↑</th>
                  <th>LOCATION</th>
                  <th>WORK MONTH</th>
                  <th>PREVIOUS READING</th>
                  <th>FIELD READING</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>{readings.content.map((record, index) => (
                <tr key={record.id}>
                  <td>
                    <Link className="field-reading-consumer-link" to={`/field-readings/${record.id}`} state={reviewState(index)}>
                      <strong>{record.consumerNo}</strong>
                    </Link>
                    <small className="field-reading-subtext">{record.consumerName?.trim() || '—'}</small>
                    <small className="field-reading-subtext">Plot {record.plotNo?.trim() || '—'}</small>
                  </td>
                  <td>
                    <strong>{record.divisionCode} / {record.areaCode}</strong>
                    <small className="field-reading-subtext">Zone {record.zoneCode}</small>
                  </td>
                  <td>{MONTHS[record.workMonth - 1] ?? record.workMonth} {record.workYear}</td>
                  <td>{displayValue(record.previousReading)}</td>
                  <td>{displayValue(record.reading)}<small className="field-reading-subtext">{dateTime(record.readingDate)}</small></td>
                  <td><span className={`field-reading-status field-reading-status-${record.status.toLowerCase()}`}>{record.status}</span></td>
                  <td><Link className="text-button" to={`/field-readings/${record.id}`} state={reviewState(index)}>Review</Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}

        {readings && readings.totalElements > 0 && (
          <div className="meter-data-pagination">
            <span>
              Showing {page * size + 1}–{Math.min((page + 1) * size, readings.totalElements)} of {readings.totalElements.toLocaleString()} records
            </span>
            <div className="pagination-actions">
              <button className="button button-secondary" type="button" disabled={page === 0 || loading} onClick={() => { setLoading(true); setError(''); setPage((current) => current - 1) }}>Previous</button>
              <span>Page {page + 1} of {Math.max(1, readings.totalPages)}</span>
              <button className="button button-secondary" type="button" disabled={page + 1 >= readings.totalPages || loading} onClick={() => { setLoading(true); setError(''); setPage((current) => current + 1) }}>Next</button>
            </div>
          </div>
        )}
      </section>
    </WorkspaceLayout>
  )
}

export default FieldReadingPage
