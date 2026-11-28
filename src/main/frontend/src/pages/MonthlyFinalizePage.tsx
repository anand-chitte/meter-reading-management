import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import WorkspaceLayout from '../components/WorkspaceLayout'
import {
  fetchActiveWorkPeriod,
  fetchMonthlyFinalizationPreview,
  finalizeMonthlyUpload,
} from '../services/organizationApi'
import type { ActiveWorkPeriod, MonthlyFinalizePreview, MonthlyFinalizationResult } from '../types/organization'
import { getErrorMessage } from '../utils/errors'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function periodName(year: number, month: number) {
  return `${MONTHS[month - 1] ?? month} ${year}`
}

function MonthlyFinalizePage() {
  const { uploadId: uploadIdParam } = useParams()
  const uploadId = Number(uploadIdParam)
  const validUploadId = Number.isSafeInteger(uploadId) && uploadId > 0
  const [preview, setPreview] = useState<MonthlyFinalizePreview | null>(null)
  const [result, setResult] = useState<MonthlyFinalizationResult | null>(null)
  const [activePeriod, setActivePeriod] = useState<ActiveWorkPeriod | null>(null)
  const [loading, setLoading] = useState(true)
  const [finalizing, setFinalizing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!validUploadId) return
    let active = true
    void fetchMonthlyFinalizationPreview(uploadId)
      .then((data) => {
        if (active) setPreview(data)
      })
      .catch((requestError: unknown) => {
        if (active) setError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    void fetchActiveWorkPeriod()
      .then((period) => {
        if (active) setActivePeriod(period)
      })
      .catch((requestError: unknown) => {
        if (active) setError(getErrorMessage(requestError))
      })
    return () => {
      active = false
    }
  }, [uploadId, validUploadId])

  async function confirmFinalization() {
    setFinalizing(true)
    setError('')
    try {
      const finalized = await finalizeMonthlyUpload(uploadId)
      setResult(finalized)
      setActivePeriod({
        workYear: finalized.workYear,
        workMonth: finalized.workMonth,
        sourceUploadId: finalized.uploadId,
        activatedAt: new Date().toISOString(),
      })
      setPreview((current) => current ? { ...current, uploadStatus: finalized.status, canFinalize: false } : current)
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setFinalizing(false)
    }
  }

  const finalized = result !== null || preview?.uploadStatus === 'FINAL'

  return (
    <WorkspaceLayout onError={setError}>
      <div className="page-heading">
        <div>
          <span className="eyebrow">MONTHLY UPLOAD · STEP 3</span>
          <h1>Review and finalize</h1>
          <p>Confirm the selected monthly meter data before making next month’s field work available.</p>
        </div>
        <div className="summary-card">
          <span className="summary-icon">✓</span>
          <span>
            <strong>{finalized ? 'Completed' : 'Final review'}</strong>
            <small>Upload {uploadIdParam}</small>
          </span>
        </div>
      </div>

      <div className="workspace-notice">
        <Link to={`/monthly-uploads/${uploadId}/review`}>Back to duplicate review</Link>
      </div>
      {!loading && (
        <div className="workspace-notice">
          {activePeriod
            ? <>Currently active work period: <strong>{periodName(activePeriod.workYear, activePeriod.workMonth)}</strong>.</>
            : 'No active work period is configured yet.'}
          {!finalized && preview && (
            <> Finalizing this upload will activate <strong>{periodName(preview.workYear, preview.workMonth)}</strong>.</>
          )}
        </div>
      )}
      {!validUploadId && <div className="notice-error workspace-notice" role="alert">Invalid monthly upload ID.</div>}
      {error && <div className="notice-error workspace-notice" role="alert">{error}</div>}

      {loading && validUploadId ? (
        <section className="card empty-state">Preparing final review…</section>
      ) : !validUploadId ? (
        <section className="card empty-state">Open final review from a valid monthly upload.</section>
      ) : error && !preview ? (
        <section className="card empty-state">Final review could not be loaded.</section>
      ) : preview && (
        <>
          <section className="card finalize-summary">
            <div className="card-heading">
              <div>
                <h2>{preview.divisionCode} / {preview.areaCode}</h2>
                <p>{preview.sourceMonth && preview.sourceYear
                  ? `Completed reading month: ${periodName(preview.sourceYear, preview.sourceMonth)}`
                  : 'Completed monthly reading upload'}
                </p>
              </div>
              <span className="code-pill">{preview.uploadStatus}</span>
            </div>
            <div className="finalize-counts">
              <span><strong>{preview.totalRows.toLocaleString()}</strong><small>uploaded rows</small></span>
              <span><strong>{preview.includedRows.toLocaleString()}</strong><small>rows to create as field work</small></span>
              <span><strong>{preview.ignoredDuplicateRows.toLocaleString()}</strong><small>duplicate rows ignored</small></span>
              <span><strong>{preview.unresolvedDuplicateGroups.toLocaleString()}</strong><small>duplicate groups unresolved</small></span>
            </div>
            <p className="finalize-period">
              Field work period: <strong>{periodName(preview.workYear, preview.workMonth)}</strong>
            </p>
            {preview.rowsWithoutZone > 0 && (
              <div className="notice-error" role="alert">
                {preview.rowsWithoutZone} selected row(s) have no zone and cannot be finalized.
              </div>
            )}
          </section>

          <section className="card meter-data-card">
            <div className="card-heading">
              <div><h2>Zones receiving field work</h2><p>Only zones represented by selected rows are included.</p></div>
              <span className="count-pill">{preview.includedZones.length}</span>
            </div>
            {preview.includedZones.length === 0 ? (
              <div className="empty-state">No zones will receive work from this upload.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>ZONE</th><th>CONSUMERS WITH WORK</th></tr></thead>
                  <tbody>{preview.includedZones.map((zone) => (
                    <tr key={zone.zoneId}>
                      <td><span className="code-pill">{zone.zoneCode}</span></td>
                      <td>{zone.consumerCount.toLocaleString()}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>

          {finalized ? (
            <div className="notice-success workspace-notice" role="status">
              Field work is available for {result?.fieldReadingCount ?? preview.includedRows} consumer(s) for {periodName(
                result?.workYear ?? preview.workYear,
                result?.workMonth ?? preview.workMonth,
              )}.
            </div>
          ) : (
            <div className="upload-footer finalize-footer">
              {!preview.canFinalize && (
                <span>
                  Resolve all duplicate selections
                  {preview.rowsWithoutZone > 0 ? ' and assign a valid zone to every selected row' : ''}
                  {' '}before confirming.
                </span>
              )}
              <button
                className="button button-primary"
                type="button"
                disabled={!preview.canFinalize || finalizing}
                onClick={() => void confirmFinalization()}
              >
                {finalizing ? 'Finalizing…' : `Confirm and create ${periodName(preview.workYear, preview.workMonth)} work`}
              </button>
            </div>
          )}
        </>
      )}
    </WorkspaceLayout>
  )
}

export default MonthlyFinalizePage
