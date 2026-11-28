import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import WorkspaceLayout from '../components/WorkspaceLayout'
import {
  fetchFieldReading,
  fetchFieldReadingManagerReview,
  fetchFieldReadingPhoto,
  fetchFieldReadings,
} from '../services/organizationApi'
import type { FieldReading, FieldReadingManagerReview, FieldReadingStatus } from '../types/organization'
import { getErrorMessage } from '../utils/errors'

type FieldReadingQueue = {
  ids: number[]
  index: number
  page: number
  size: number
  totalPages: number
  filters: {
    status?: FieldReadingStatus
    divisionCode?: string
    areaId?: number
    zoneId?: number
    workYear?: number
    workMonth?: number
    search?: string
  }
}

type FieldReadingLocationState = {
  fieldReadingQueue?: FieldReadingQueue
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function valueOrDash(value: string | number | null | undefined) {
  return value === null || value === undefined || value === '' ? '—' : value
}

function dateTime(value: string | null) {
  return value ? new Date(value).toLocaleString() : '—'
}

function period(year: number, month: number) {
  return `${MONTHS[month - 1] ?? month} ${year}`
}

function FieldReadingReviewPage() {
  const { id: idParam } = useParams()
  return <FieldReadingReviewContent key={idParam} idParam={idParam} />
}

function FieldReadingReviewContent({ idParam }: { idParam: string | undefined }) {
  const location = useLocation()
  const navigate = useNavigate()
  const id = Number(idParam)
  const validId = Number.isSafeInteger(id) && id > 0
  const queue = (location.state as FieldReadingLocationState | null)?.fieldReadingQueue
  const [reading, setReading] = useState<FieldReading | null>(null)
  const [managerReview, setManagerReview] = useState<FieldReadingManagerReview | null>(null)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [photoZoom, setPhotoZoom] = useState(1)
  const [photoRotation, setPhotoRotation] = useState(0)
  const [loading, setLoading] = useState(true)
  const [photoLoading, setPhotoLoading] = useState(false)
  const [navigatingQueue, setNavigatingQueue] = useState(false)
  const [error, setError] = useState('')
  const [photoError, setPhotoError] = useState('')

  useEffect(() => {
    if (!validId) return
    let active = true
    let objectUrl: string | null = null

    void Promise.all([fetchFieldReading(id), fetchFieldReadingManagerReview(id)])
      .then(([data, review]) => {
        if (!active) return
        setReading(data)
        setManagerReview(review)
        setError('')
        setPhotoError('')
        setPhotoUrl(null)
        const photoAvailable = review.photoAvailable || data.photoAvailable
        setPhotoLoading(photoAvailable)
        if (photoAvailable) {
          void fetchFieldReadingPhoto(id)
            .then((photo) => {
              if (!active) return
              objectUrl = URL.createObjectURL(photo)
              setPhotoUrl(objectUrl)
              setPhotoZoom(1)
              setPhotoRotation(0)
            })
            .catch((requestError: unknown) => {
              if (active) setPhotoError(getErrorMessage(requestError))
            })
            .finally(() => {
              if (active) setPhotoLoading(false)
            })
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setReading(null)
          setManagerReview(null)
          setError(getErrorMessage(requestError))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [id, validId])

  const moveThroughQueue = async (direction: -1 | 1) => {
    if (!queue || navigatingQueue) return
    setNavigatingQueue(true)
    setError('')
    try {
      let targetPage = queue.page
      let targetIds = queue.ids
      let targetIndex = queue.index + direction
      if (targetIndex < 0 || targetIndex >= targetIds.length) {
        targetPage += direction
        if (targetPage < 0 || targetPage >= queue.totalPages) return
        const result = await fetchFieldReadings(targetPage, queue.size, queue.filters)
        targetIds = result.content.map((record) => record.id)
        targetIndex = direction > 0 ? 0 : targetIds.length - 1
        if (targetIds.length === 0) {
          setError('No field reading is available in the adjacent page.')
          return
        }
      }
      const targetId = targetIds[targetIndex]
      if (targetId === undefined) return
      navigate(`/field-readings/${targetId}`, {
        state: {
          fieldReadingQueue: {
            ...queue,
            ids: targetIds,
            index: targetIndex,
            page: targetPage,
          },
        },
      })
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    } finally {
      setNavigatingQueue(false)
    }
  }

  const canGoPrevious = !!queue && (queue.index > 0 || queue.page > 0)
  const canGoNext = !!queue && (
    queue.index < queue.ids.length - 1 || queue.page + 1 < queue.totalPages
  )

  return (
    <WorkspaceLayout onError={setError}>
      <div className="page-heading">
        <div>
          <span className="eyebrow">FIELD OPERATIONS · ADMIN REVIEW</span>
          <h1>Review field reading</h1>
          <p>Inspect the consumer’s submitted meter reading and evidence photo.</p>
        </div>
        {reading && (
          <div className="summary-card">
            <span className="summary-icon">▤</span>
            <span><strong>{reading.consumerNo}</strong><small>{reading.zoneCode} · {period(reading.workYear, reading.workMonth)}</small></span>
          </div>
        )}
      </div>

      <div className="field-reading-review-nav">
        <Link
          to="/field-readings"
          state={queue ? { fieldReadingListState: { filters: queue.filters, page: queue.page, size: queue.size } } : undefined}
        >
          Back to field readings
        </Link>
        <div className="field-reading-review-actions">
          {queue && (
            <div className="field-reading-queue-actions">
              <button
                className="button button-secondary"
                type="button"
                onClick={() => { void moveThroughQueue(-1) }}
                disabled={!canGoPrevious || navigatingQueue}
              >
                Previous
              </button>
              <span>{queue.index + 1} of {queue.ids.length}</span>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => { void moveThroughQueue(1) }}
                disabled={!canGoNext || navigatingQueue}
              >
                Next
              </button>
            </div>
          )}
          {reading && <span className={`field-reading-status field-reading-status-${reading.status.toLowerCase()}`}>{reading.status}</span>}
        </div>
      </div>
      {!validId && <div className="notice-error workspace-notice" role="alert">Invalid field-reading ID.</div>}
      {error && <div className="notice-error workspace-notice" role="alert">{error}</div>}

      {loading ? (
        <section className="card empty-state">Loading field-reading details…</section>
      ) : !validId ? (
        <section className="card empty-state">Open a field reading from the field readings list.</section>
      ) : error && !reading ? (
        <section className="card empty-state">Field-reading details could not be loaded.</section>
      ) : reading && (
        <div className="field-reading-review-layout">
          <section className="card field-reading-photo-card">
            <div className="card-heading">
              <div><h2>Meter photo</h2><p>Photo submitted by the worker or manager as evidence.</p></div>
            </div>
            {photoLoading ? (
              <div className="field-reading-photo-placeholder">Loading meter photo…</div>
            ) : photoError ? (
              <div className="field-reading-photo-placeholder" role="alert">{photoError}</div>
            ) : photoUrl ? (
              <>
                <div className="field-reading-photo-tools" aria-label="Photo controls">
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setPhotoZoom((current) => Math.max(0.5, Math.round((current - 0.25) * 100) / 100))}
                    disabled={photoZoom <= 0.5}
                    aria-label="Zoom out"
                  >
                    −
                  </button>
                  <span aria-live="polite">{Math.round(photoZoom * 100)}%</span>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setPhotoZoom((current) => Math.min(3, Math.round((current + 0.25) * 100) / 100))}
                    disabled={photoZoom >= 3}
                    aria-label="Zoom in"
                  >
                    +
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setPhotoRotation((current) => (current - 90 + 360) % 360)}
                    aria-label="Rotate photo counterclockwise"
                  >
                    Rotate left
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setPhotoRotation((current) => (current + 90) % 360)}
                    aria-label="Rotate photo clockwise"
                  >
                    Rotate right
                  </button>
                  <button
                    className="text-button"
                    type="button"
                    onClick={() => {
                      setPhotoZoom(1)
                      setPhotoRotation(0)
                    }}
                  >
                    Reset
                  </button>
                </div>
                <div className="field-reading-photo-stage">
                  <img
                    className="field-reading-photo"
                    src={photoUrl}
                    alt={`Meter evidence for consumer ${reading.consumerNo}`}
                    style={{ transform: `scale(${photoZoom}) rotate(${photoRotation}deg)` }}
                  />
                </div>
                <a className="field-reading-photo-original" href={photoUrl} target="_blank" rel="noreferrer">
                  Open original photo
                </a>
              </>
            ) : (
              <div className="field-reading-photo-placeholder">
                <span className="empty-icon">▧</span>
                <strong>{managerReview?.photoAvailable || reading.photoAvailable ? 'Photo could not be displayed' : 'No photo submitted'}</strong>
                <span>{managerReview?.photoAvailable || reading.photoAvailable ? 'The stored photo is unavailable.' : 'A photo will appear here after a worker or manager submits one.'}</span>
              </div>
            )}
          </section>

          <section className="card field-reading-detail-card">
            <div className="card-heading">
              <div><h2>Reading and consumer details</h2><p>Field submission compared with the monthly master reading.</p></div>
            </div>
            <div className="field-reading-detail-grid">
              <span><small>Consumer number</small><strong>{reading.consumerNo}</strong></span>
              <span><small>Consumer name</small><strong>{reading.consumerName?.trim() || '—'}</strong></span>
              <span><small>Plot number</small><strong>{reading.plotNo?.trim() || '—'}</strong></span>
              <span><small>Division / area / zone</small><strong>{reading.divisionCode} / {reading.areaCode} / {reading.zoneCode}</strong></span>
              <span><small>Field work month</small><strong>{period(reading.workYear, reading.workMonth)}</strong></span>
              <span><small>Source reading month</small><strong>{period(reading.sourceYear, reading.sourceMonth)}</strong></span>
              <span><small>Previous reading</small><strong>{valueOrDash(reading.previousReading)}</strong></span>
              <span><small>Submitted field reading</small><strong>{valueOrDash(reading.reading)}</strong></span>
              <span><small>Manager-reviewed reading</small><strong>{valueOrDash(managerReview?.managerReading)}</strong></span>
              <span><small>Manager remark</small><strong>{valueOrDash(managerReview?.managerRemark)}</strong></span>
              <span><small>Reviewed by / at</small><strong>{valueOrDash(managerReview?.reviewedBy)} · {dateTime(managerReview?.reviewedAt ?? null)}</strong></span>
              <span><small>Reading date</small><strong>{dateTime(reading.readingDate)}</strong></span>
              <span><small>OCR reading</small><strong>{valueOrDash(reading.ocrReading)}</strong></span>
              <span><small>OCR confidence</small><strong>{reading.ocrConfidence === null ? '—' : `${reading.ocrConfidence}%`}</strong></span>
              <span><small>Captured by</small><strong>{valueOrDash(reading.capturedBy)}</strong></span>
              <span><small>Captured at</small><strong>{dateTime(reading.capturedAt)}</strong></span>
              <span><small>Synced at</small><strong>{dateTime(reading.syncedAt)}</strong></span>
              <span><small>Field-reading ID</small><strong>{reading.id}</strong></span>
            </div>
          </section>
        </div>
      )}
    </WorkspaceLayout>
  )
}

export default FieldReadingReviewPage
