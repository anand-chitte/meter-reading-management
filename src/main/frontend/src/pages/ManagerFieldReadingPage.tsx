import {useEffect, useMemo, useRef, useState} from 'react'
import WorkspaceLayout from '../components/WorkspaceLayout'
import {
  fetchFieldReadingLocations,
  fetchFieldReadingManagerReview,
  fetchFieldReadingManagerReviewPhoto,
  fetchFieldReadings,
  fetchFieldReadingWorkPeriods,
  saveFieldReadingManagerReview,
} from '../services/organizationApi'
import type {
  FieldReadingLocationOption,
  FieldReadingManagerReview,
  FieldReadingPage as FieldReadingPageResult,
  FieldReadingPeriod,
} from '../types/organization'
import {
  choosePhotoRoot,
  ensurePhotoRootPermission,
  findConsumerPhoto,
  findConsumerPhotoInFiles,
  getExpectedPhotoPath,
  loadPhotoRoot,
  supportsDirectoryPicker,
  type LocalDirectoryHandle,
} from '../utils/managerPhotoFolder'
import {getErrorMessage} from '../utils/errors'

const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
]
const PAGE_SIZE = 50

function formatPeriod(period: FieldReadingPeriod) {
    return `${MONTHS[period.month - 1] ?? period.month} ${period.year}`
}

function ManagerFieldReadingPage() {
    const [queue, setQueue] = useState<FieldReadingPageResult | null>(null)
    const [queuePage, setQueuePage] = useState(0)
    const [recordIndex, setRecordIndex] = useState(0)
    const [locations, setLocations] = useState<FieldReadingLocationOption[]>([])
    const [periods, setPeriods] = useState<FieldReadingPeriod[]>([])
    const [divisionCode, setDivisionCode] = useState('')
    const [areaId, setAreaId] = useState('')
    const [zoneId, setZoneId] = useState('')
    const [search, setSearch] = useState('')
    const [periodValue, setPeriodValue] = useState('')
    const [root, setRoot] = useState<LocalDirectoryHandle | null>(null)
    const [fallbackPhotoFiles, setFallbackPhotoFiles] = useState<File[] | null>(null)
    const [fallbackFolderName, setFallbackFolderName] = useState('')
    const folderInputRef = useRef<HTMLInputElement>(null)
    const [rootAccess, setRootAccess] = useState<'loading' | 'missing' | 'granted' | 'blocked'>('loading')
    const [review, setReview] = useState<FieldReadingManagerReview | null>(null)
    const [readingValue, setReadingValue] = useState('')
    const [remark, setRemark] = useState('')
    const [photo, setPhoto] = useState<File | null>(null)
    const [photoZoom, setPhotoZoom] = useState(1)
    const [photoRotation, setPhotoRotation] = useState(0)
    const [loadingQueue, setLoadingQueue] = useState(true)
    const [loadingReview, setLoadingReview] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [photoNotice, setPhotoNotice] = useState('')
    const [success, setSuccess] = useState('')

    const queuedReading = queue?.content[recordIndex] ?? null
    const currentReading = useMemo(() => {
        if (!queuedReading) return null
        const currentArea = locations.find((location) => location.areaId === queuedReading.areaId)
        const areaName = currentArea?.areaName?.trim() || queuedReading.areaName?.trim() || null
        return { ...queuedReading, areaName }
    }, [locations, queuedReading])
    const selectedPeriod = periods.find((period) => `${period.year}-${period.month}` === periodValue)
    const selectedWorkYear = selectedPeriod?.year
    const selectedWorkMonth = selectedPeriod?.month
    const divisions = [...new Map(locations.map((location) => [
        location.divisionCode,
        {code: location.divisionCode, name: location.divisionName},
    ])).values()]
    const visibleAreas = [...new Map(locations
        .filter((location) => !divisionCode || location.divisionCode === divisionCode)
        .map((location) => [
        location.areaId,
        {id: location.areaId, code: location.areaCode, name: location.areaName},
    ])).values()]
    const visibleAreaIds = new Set(visibleAreas.map((area) => area.id))
    const visibleZones = [...new Map(locations
        .filter((location) => areaId
            ? location.areaId === Number(areaId)
            : visibleAreaIds.has(location.areaId))
        .map((location) => [
            location.zoneId,
            {id: location.zoneId, code: location.zoneCode, name: location.zoneName},
        ])).values()]

    const resetQueuePosition = () => {
        setLoadingQueue(true)
        setLoadingReview(true)
        setQueue(null)
        setQueuePage(0)
        setRecordIndex(0)
        setPhoto(null)
        setError('')
    }

    useEffect(() => {
        folderInputRef.current?.setAttribute('webkitdirectory', '')
        folderInputRef.current?.setAttribute('directory', '')
    }, [])

    useEffect(() => {
        let active = true
        void Promise.all([
            fetchFieldReadingLocations(),
            fetchFieldReadingWorkPeriods(),
            loadPhotoRoot(),
        ])
            .then(async ([locationItems, availablePeriods, savedRoot]) => {
                if (!active) return
                setLocations(locationItems)
                setPeriods(availablePeriods)
                setRoot(savedRoot)
                if (!savedRoot) {
                    setRootAccess('missing')
                    return
                }
                const granted = await savedRoot.queryPermission({mode: 'read'})
                if (active) setRootAccess(granted === 'granted' ? 'granted' : 'blocked')
            })
            .catch((requestError: unknown) => {
                if (active) {
                    setRootAccess('missing')
                    setError(getErrorMessage(requestError))
                }
            })
        return () => {
            active = false
        }
    }, [])

    useEffect(() => {
        let active = true
        const filters = {
            ...(divisionCode ? {divisionCode} : {}),
            ...(areaId ? {areaId: Number(areaId)} : {}),
            ...(zoneId ? {zoneId: Number(zoneId)} : {}),
            ...(search.trim() ? {search: search.trim()} : {}),
            ...(selectedWorkYear && selectedWorkMonth
                ? {workYear: selectedWorkYear, workMonth: selectedWorkMonth}
                : {}),
        }
        const timer = window.setTimeout(() => {
          void fetchFieldReadings(0, PAGE_SIZE, filters)
            .then((result) => {
                if (!active) return
                setQueue(result)
            })
            .catch((requestError: unknown) => {
                if (active) {
                    setError(getErrorMessage(requestError))
                    setQueue(null)
                }
            })
            .finally(() => {
                if (active) setLoadingQueue(false)
            })
        }, 250)
        return () => {
            active = false
            window.clearTimeout(timer)
        }
    }, [areaId, divisionCode, periodValue, periods, search, selectedWorkMonth, selectedWorkYear, zoneId])

    useEffect(() => {
        if (!currentReading) return

        let active = true
        void fetchFieldReadingManagerReview(currentReading.id)
            .then(async (managerReview) => {
                if (!active) return
                setReview(managerReview)
                setReadingValue(managerReview.managerReading?.toString() ?? currentReading.reading?.toString() ?? '')
                setRemark(managerReview.managerRemark ?? '')
                setPhoto(null)
                setPhotoNotice('')

                if (root && rootAccess === 'granted') {
                    try {
                        const matchingPhoto = await findConsumerPhoto(root, currentReading)
                        if (matchingPhoto) {
                            if (active) setPhoto(matchingPhoto)
                            return
                        }
                        if (active) setPhotoNotice(`No matching photo found. Expected path: ${getExpectedPhotoPath(root.name, currentReading)}`)
                    } catch (photoErrorValue: unknown) {
                        if (active) setPhotoNotice(`${getExpectedPhotoPath(root.name, currentReading)} — ${getPhotoFolderErrorMessage(photoErrorValue)}`)
                    }
                } else if (root) {
                    setPhotoNotice('Grant access to the saved photo folder to find this consumer’s photo.')
                } else if (fallbackPhotoFiles) {
                    const matchingPhoto = findConsumerPhotoInFiles(fallbackPhotoFiles, currentReading)
                    if (matchingPhoto) {
                        setPhoto(matchingPhoto)
                    } else {
                        setPhotoNotice(`No matching photo found. Expected path: ${getExpectedPhotoPath(fallbackFolderName, currentReading)}`)
                    }
                } else {
                    setPhotoNotice('Select the Photos root folder to find this consumer’s photo.')
                }

                if (managerReview.photoAvailable) {
                    const savedPhoto = await fetchFieldReadingManagerReviewPhoto(currentReading.id)
                    if (!active) return
                    const contentType = savedPhoto.type || 'image/jpeg'
                    setPhoto((currentPhoto) => currentPhoto
                        ?? new File([savedPhoto], `${currentReading.consumerNo}.jpg`, {type: contentType}))
                }
            })
            .catch((requestError: unknown) => {
                if (active) setError(getErrorMessage(requestError))
            })
            .finally(() => {
                if (active) setLoadingReview(false)
            })
        return () => {
            active = false
        }
    }, [currentReading, fallbackFolderName, fallbackPhotoFiles, root, rootAccess])

    const photoUrl = useMemo(() => photo ? URL.createObjectURL(photo) : '', [photo])
    useEffect(() => {
        return () => {
            if (photoUrl) URL.revokeObjectURL(photoUrl)
        }
    }, [photoUrl])

    const chooseRoot = async () => {
        setError('')
        if (!supportsDirectoryPicker()) {
            folderInputRef.current?.click()
            return
        }
        try {
            const selectedRoot = await choosePhotoRoot()
            const granted = await ensurePhotoRootPermission(selectedRoot)
            setRoot(selectedRoot)
            setFallbackPhotoFiles(null)
            setFallbackFolderName('')
            setRootAccess(granted ? 'granted' : 'blocked')
            setPhotoNotice(granted ? '' : 'Browser permission to read the selected folder was denied.')
        } catch (requestError: unknown) {
              if (!isPickerCancelled(requestError)) {
                  setError(getPhotoFolderErrorMessage(requestError))
              }
        }
    }

    const grantRootAccess = async () => {
        if (!root) {
            await chooseRoot()
            return
        }
        setError('')
        try {
            const granted = await ensurePhotoRootPermission(root)
            setRootAccess(granted ? 'granted' : 'blocked')
            if (!granted) setError('Browser permission to read the selected folder was denied.')
        } catch (requestError: unknown) {
              setError(getPhotoFolderErrorMessage(requestError))
        }
    }

    const moveQueue = async (direction: -1 | 1) => {
        if (!queue || !currentReading) return
        setError('')
        setSuccess('')
        const nextIndex = recordIndex + direction
        if (nextIndex >= 0 && nextIndex < queue.content.length) {
            setLoadingReview(true)
            setReview(null)
            setPhoto(null)
            setPhotoNotice('')
            setRecordIndex(nextIndex)
            return
        }
        const nextPage = queuePage + direction
        if (nextPage < 0 || nextPage >= queue.totalPages) return
        setLoadingQueue(true)
        setLoadingReview(true)
        setReview(null)
        setPhoto(null)
        setPhotoNotice('')
        try {
            const filters = {
                ...(divisionCode ? {divisionCode} : {}),
                ...(areaId ? {areaId: Number(areaId)} : {}),
                ...(zoneId ? {zoneId: Number(zoneId)} : {}),
                ...(search.trim() ? {search: search.trim()} : {}),
                ...(selectedPeriod ? {workYear: selectedPeriod.year, workMonth: selectedPeriod.month} : {}),
            }
            const result = await fetchFieldReadings(nextPage, PAGE_SIZE, filters)
            if (result.content.length === 0) {
                setError('No field-reading records are available on the adjacent page.')
                return
            }
            setQueue(result)
            setQueuePage(nextPage)
            setRecordIndex(direction > 0 ? 0 : result.content.length - 1)
        } catch (requestError: unknown) {
            setError(getErrorMessage(requestError))
        } finally {
            setLoadingQueue(false)
        }
    }

    const saveReview = async (advance: boolean) => {
        if (!currentReading || !photo) {
            setError('A photo and manager reading are required before saving.')
            return
        }
        if (!readingValue.trim() || !Number.isFinite(Number(readingValue)) || Number(readingValue) < 0) {
            setError('Enter a valid non-negative meter reading.')
            return
        }
        setSaving(true)
        setError('')
        setSuccess('')
        try {
            const savedReview = await saveFieldReadingManagerReview(
                currentReading.id,
                readingValue,
                remark,
                photo,
            )
            setReview(savedReview)
            setSuccess(`Review saved for consumer ${currentReading.consumerNo}.`)
            if (advance) await moveQueue(1)
        } catch (requestError: unknown) {
            setError(getErrorMessage(requestError))
        } finally {
            setSaving(false)
        }
    }

    const reviewNumber = queue ? queuePage * PAGE_SIZE + recordIndex + 1 : 0
    const expectedPhotoPath = currentReading
        ? getExpectedPhotoPath((root?.name ?? fallbackFolderName) || 'Photos', currentReading)
        : ''
    const hasPrevious = !!queue && (recordIndex > 0 || queuePage > 0)
    const hasNext = !!queue && (recordIndex < queue.content.length - 1 || queuePage + 1 < queue.totalPages)

    return (
        <WorkspaceLayout onError={setError}>
            <div className="page-heading">
                <div>
                    <span className="eyebrow">FIELD OPERATIONS · MANAGER</span>
                    <h1>Manager reading review</h1>
                    <p>Match each consumer’s local meter photo, enter the reading, and save it for admin review.</p>
                </div>
                <div className="summary-card">
                    <span className="summary-icon">▤</span>
                    <span><strong>{queue?.totalElements.toLocaleString() ?? '—'}</strong><small>work items in queue</small></span>
                </div>
            </div>

            {error && <div className="notice-error workspace-notice" role="alert">{error}</div>}
            {success && <div className="notice-success workspace-notice" role="status">{success}</div>}

            <section className="card manager-photo-folder">
                <div>
                    <strong>Local photo folder</strong>
                    <span>
            {root
              ? `${root.name} is selected${rootAccess === 'granted' ? ' and ready' : ''}.`
              : fallbackPhotoFiles
                ? `${fallbackFolderName} is selected for this browser session.`
                : 'Select the Photos parent folder once.'}
                        {' '}Expected structure: year / month / area / consumer number photo.
          </span>
                </div>
                <button className="button button-secondary" type="button"
                        onClick={() => void (root && rootAccess !== 'granted' ? grantRootAccess() : chooseRoot())}>
                    {root && rootAccess !== 'granted'
                      ? 'Grant folder access'
                      : (root || fallbackPhotoFiles ? 'Change folder' : 'Select Photos folder')}
                </button>
                <input
                  ref={folderInputRef}
                  className="manager-folder-input"
                  type="file"
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? [])
                    const selectedFolder = files[0]?.webkitRelativePath.split('/')[0] ?? ''
                    setFallbackPhotoFiles(files)
                    setFallbackFolderName(selectedFolder || 'Selected folder')
                    setRoot(null)
                    setRootAccess('granted')
                    setPhoto(null)
                    setPhotoNotice('')
                    setError(files.length ? '' : 'The selected folder did not contain any files.')
                    event.target.value = ''
                  }}
                />
            </section>

            <section className="card field-reading-filters manager-review-filters">
                <label className="field meter-upload-select">
                    <span>Division</span>
                    <select
                        value={divisionCode}
                        onChange={(event) => {
                            resetQueuePosition()
                            setDivisionCode(event.target.value)
                            setAreaId('')
                            setZoneId('')
                        }}
                        disabled={loadingQueue}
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
                            resetQueuePosition()
                            setAreaId(event.target.value)
                            setZoneId('')
                        }}
                        disabled={loadingQueue}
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
                            resetQueuePosition()
                            setZoneId(event.target.value)
                        }}
                        disabled={loadingQueue}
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
                            resetQueuePosition()
                            setPeriodValue(event.target.value)
                        }}
                        disabled={loadingQueue}
                    >
                        <option value="">All months</option>
                        {periods.map((period) => (
                            <option key={`${period.year}-${period.month}`} value={`${period.year}-${period.month}`}>
                                {formatPeriod(period)}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="field field-reading-filter-search">
                    <span>Search reviews</span>
                    <input
                        type="search"
                        value={search}
                        placeholder="Consumer number, name, or plot"
                        onChange={(event) => {
                            resetQueuePosition()
                            setSearch(event.target.value)
                        }}
                    />
                </label>
                <span className="manager-queue-position">
          {queue && queue.totalElements > 0
              ? `Work item ${reviewNumber} of ${queue.totalElements.toLocaleString()}`
              : 'Choose a month or area, or review all available work.'}
        </span>
            </section>

            {loadingQueue ? (
                <section className="card empty-state">Loading manager work queue…</section>
            ) : !currentReading ? (
                <section className="card empty-state">
                    <strong>No field-reading work found</strong>
                    <span>Finalize a monthly upload to create work for manager review.</span>
                </section>
            ) : (
                <>
                    <div className="manager-review-navigation">
                        <button className="button button-secondary" type="button" onClick={() => void moveQueue(-1)}
                                disabled={!hasPrevious || loadingReview || saving}>
                            Previous
                        </button>
                        <span>{reviewNumber} / {queue?.totalElements.toLocaleString()}</span>
                        <button className="button button-secondary" type="button" onClick={() => void moveQueue(1)}
                                disabled={!hasNext || loadingReview || saving}>
                            Next
                        </button>
                    </div>

                    <div className="field-reading-review-layout manager-review-layout">
                        <section className="card field-reading-photo-card">
                            <div className="card-heading">
                                <div><h2>Consumer meter photo</h2><p>{currentReading.areaCode} · {formatPeriod({
                                    year: currentReading.workYear,
                                    month: currentReading.workMonth
                                })}</p></div>
                                {review?.reviewedAt && <span
                                    className="field-reading-status field-reading-status-uploaded">REVIEWED</span>}
                            </div>
                            {loadingReview ? (
                                <div className="field-reading-photo-placeholder">Loading consumer photo…</div>
                            ) : photoUrl ? (
                                <>
                                    <div className="field-reading-photo-tools" aria-label="Photo controls">
                                        <button className="button button-secondary" type="button"
                                                onClick={() => setPhotoZoom((value) => Math.max(0.5, Math.round((value - 0.25) * 100) / 100))}
                                                disabled={photoZoom <= 0.5} aria-label="Zoom out">−
                                        </button>
                                        <span aria-live="polite">{Math.round(photoZoom * 100)}%</span>
                                        <button className="button button-secondary" type="button"
                                                onClick={() => setPhotoZoom((value) => Math.min(3, Math.round((value + 0.25) * 100) / 100))}
                                                disabled={photoZoom >= 3} aria-label="Zoom in">+
                                        </button>
                                        <button className="button button-secondary" type="button"
                                                onClick={() => setPhotoRotation((value) => (value - 90 + 360) % 360)}>Rotate
                                            left
                                        </button>
                                        <button className="button button-secondary" type="button"
                                                onClick={() => setPhotoRotation((value) => (value + 90) % 360)}>Rotate
                                            right
                                        </button>
                                        <button className="text-button" type="button" onClick={() => {
                                            setPhotoZoom(1);
                                            setPhotoRotation(0)
                                        }}>Reset
                                        </button>
                                    </div>
                                    <div className="field-reading-photo-stage">
                                        <img
                                            className="field-reading-photo"
                                            src={photoUrl}
                                            alt={`Meter photo for consumer ${currentReading.consumerNo}`}
                                            style={{transform: `scale(${photoZoom}) rotate(${photoRotation}deg)`}}
                                        />
                                    </div>
                                </>
                            ) : (
                                <div className="field-reading-photo-placeholder">
                                    <span className="empty-icon">▧</span>
                                    <strong>Photo required</strong>
                                    <span>{photoNotice || 'Find the consumer image under the selected photo root, or choose a photo manually.'}</span>
                                </div>
                            )}
                            {photoNotice && photoUrl && <div className="manager-photo-notice">{photoNotice}</div>}
                            <div className="manager-photo-path">
                                <small>Expected photo path</small>
                                <code>{expectedPhotoPath}</code>
                            </div>
                            <label className="manager-photo-upload">
                                <span>{photo ? 'Replace photo' : 'Choose photo manually'}</span>
                                <input
                                    key={currentReading.id}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,image/avif"
                                    onChange={(event) => {
                                        setPhoto(event.target.files?.[0] ?? null)
                                        setPhotoNotice('')
                                    }}
                                />
                            </label>
                        </section>

                        <section className="card field-reading-detail-card">
                            <div className="card-heading">
                                <div><h2>Reading and review</h2><p>Enter the meter value shown in the photo.</p></div>
                            </div>
                            <div className="field-reading-detail-grid">
                                <span><small>Consumer number</small><strong>{currentReading.consumerNo}</strong></span>
                                <span><small>Consumer name</small><strong>{currentReading.consumerName?.trim() || '—'}</strong></span>
                                <span><small>Plot number</small><strong>{currentReading.plotNo?.trim() || '—'}</strong></span>
                                <span><small>Division / area / zone</small><strong>{currentReading.divisionCode} / {currentReading.areaCode} / {currentReading.zoneCode}</strong></span>
                                <span><small>Work month</small><strong>{formatPeriod({
                                    year: currentReading.workYear,
                                    month: currentReading.workMonth
                                })}</strong></span>
                                <span><small>Previous reading</small><strong>{currentReading.previousReading ?? '—'}</strong></span>
                            </div>
                            <div className="manager-reading-form">
                                <label className="field">
                                    <span>Manager reading <b aria-hidden="true">*</b></span>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.001"
                                        value={readingValue}
                                        onChange={(event) => setReadingValue(event.target.value)}
                                        required
                                        disabled={loadingReview || saving}
                                    />
                                </label>
                                <label className="field">
                                    <span>Remark</span>
                                    <textarea
                                        value={remark}
                                        onChange={(event) => setRemark(event.target.value)}
                                        rows={4}
                                        maxLength={2000}
                                        disabled={loadingReview || saving}
                                        placeholder="Optional review note"
                                    />
                                </label>
                                {review?.reviewedBy && (
                                    <p className="manager-review-meta">Last saved
                                        by {review.reviewedBy}{review.reviewedAt ? ` · ${new Date(review.reviewedAt).toLocaleString()}` : ''}</p>
                                )}
                                <div className="manager-review-save-actions">
                                    <button
                                        className="button button-secondary"
                                        type="button"
                                        onClick={() => void saveReview(false)}
                                        disabled={saving || loadingReview || !photo}
                                    >
                                        Save review
                                    </button>
                                    <button
                                        className="button button-primary"
                                        type="button"
                                        onClick={() => void saveReview(true)}
                                        disabled={saving || loadingReview || !photo}
                                    >
                                        {saving ? 'Saving…' : 'Save and next'}
                                    </button>
                                </div>
                                {(!photo || !readingValue.trim()) && (
                                    <small className="manager-required-note">A photo and a manager reading are required
                                        to save.</small>
                                )}
                            </div>
                        </section>
                    </div>
                </>
            )}
        </WorkspaceLayout>
    )
}

function isPickerCancelled(error: unknown) {
    return error instanceof DOMException && error.name === 'AbortError'
}

function getPhotoFolderErrorMessage(error: unknown) {
    if (error instanceof DOMException || error instanceof Error) {
        if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
            return `${error.name}: ${error.message || 'Folder access was blocked. Use Chrome or Edge on localhost/HTTPS and allow folder access.'}`
        }
        return error.message ? `${error.name}: ${error.message}` : error.name
    }
    return getErrorMessage(error)
}

export default ManagerFieldReadingPage
