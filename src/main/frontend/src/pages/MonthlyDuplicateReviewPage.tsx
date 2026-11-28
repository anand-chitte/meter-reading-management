import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import WorkspaceLayout from '../components/WorkspaceLayout'
import { fetchMonthlyDuplicateGroups, selectMonthlyDuplicateRow } from '../services/organizationApi'
import type { MonthlyDuplicateGroup } from '../types/organization'
import { getErrorMessage } from '../utils/errors'

function displayValue(value: string | number | null | undefined) {
  return value === null || value === undefined || value === '' ? '—' : value
}

function MonthlyDuplicateReviewPage() {
  const { uploadId: uploadIdParam } = useParams()
  const uploadId = Number(uploadIdParam)
  const validUploadId = Number.isSafeInteger(uploadId) && uploadId > 0
  const [groups, setGroups] = useState<MonthlyDuplicateGroup[]>([])
  const [choices, setChoices] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [savingConsumer, setSavingConsumer] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!validUploadId) return

    let active = true
    void fetchMonthlyDuplicateGroups(uploadId)
      .then((items) => {
        if (!active) return
        setGroups(items)
        setChoices(Object.fromEntries(items.flatMap((group) => {
          const selected = group.rows.find((row) => row.selectedForFieldWork)
          return selected ? [[group.consumerNo, selected.id]] : []
        })))
      })
      .catch((requestError: unknown) => {
        if (active) setError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [uploadId, validUploadId])

  async function saveChoice(group: MonthlyDuplicateGroup) {
    const selectedRowId = choices[group.consumerNo]
    if (!selectedRowId) return

    setSavingConsumer(group.consumerNo)
    setError('')
    setNotice('')
    try {
      const updatedGroup = await selectMonthlyDuplicateRow(uploadId, group.consumerNo, selectedRowId)
      setGroups((current) => current.map((item) =>
        item.consumerNo === updatedGroup.consumerNo ? updatedGroup : item,
      ))
      setNotice(`Saved the selected row for consumer ${group.consumerNo}.`)
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSavingConsumer(null)
    }
  }

  const selectedGroupCount = groups.filter((group) =>
    group.rows.some((row) => row.selectedForFieldWork),
  ).length
  const choicesSaved = groups.every((group) => {
    const savedRow = group.rows.find((row) => row.selectedForFieldWork)
    return savedRow !== undefined && savedRow.id === choices[group.consumerNo]
  })

  return (
    <WorkspaceLayout onError={setError}>
      <div className="page-heading">
        <div>
          <span className="eyebrow">MONTHLY UPLOAD · STEP 2</span>
          <h1>Review duplicate consumers</h1>
          <p>Choose the single meter-data row to keep for each consumer duplicated in this upload.</p>
        </div>
        <div className="summary-card">
          <span className="summary-icon">✓</span>
          <span><strong>{selectedGroupCount} / {groups.length}</strong><small>duplicate groups resolved</small></span>
        </div>
      </div>

      <div className="workspace-notice duplicate-review-navigation">
        <Link to="/monthly-data">Back to monthly meter data</Link>
        {!loading && choicesSaved && !error && (
          <Link className="button button-primary" to={`/monthly-uploads/${uploadId}/finalize`}>
            Continue to final review
          </Link>
        )}
        {!loading && !choicesSaved && (
          <span>Save every duplicate selection before continuing.</span>
        )}
      </div>
      {!validUploadId && <div className="notice-error workspace-notice" role="alert">Invalid monthly upload ID.</div>}
      {error && <div className="notice-error workspace-notice" role="alert">{error}</div>}
      {notice && <div className="notice-success workspace-notice" role="status">{notice}</div>}

      {loading && validUploadId ? (
        <section className="card empty-state">Loading duplicate consumers…</section>
      ) : !validUploadId ? (
        <section className="card empty-state">Open a review from a valid monthly upload.</section>
      ) : error && groups.length === 0 ? (
        <section className="card empty-state">Duplicate rows could not be loaded.</section>
      ) : groups.length === 0 ? (
        <section className="card empty-state">
          <strong>No duplicate consumers found</strong>
          <span>Every consumer appears once in this upload.</span>
        </section>
      ) : groups.map((group) => {
        const selectedRowId = choices[group.consumerNo]
        const savedRowId = group.rows.find((row) => row.selectedForFieldWork)?.id
        const isResolved = savedRowId !== undefined
        const hasUnsavedChoice = selectedRowId !== savedRowId
        return (
          <section className="card meter-data-card" key={group.consumerNo}>
            <div className="card-heading">
              <div>
                <h2>Consumer {group.consumerNo}</h2>
                <p>{group.rows.length} rows · {hasUnsavedChoice ? 'unsaved selection' : isResolved ? 'selection saved' : 'selection required'}</p>
              </div>
              <button
                className="button button-primary"
                type="button"
                disabled={!selectedRowId || savingConsumer !== null}
                onClick={() => void saveChoice(group)}
              >
                {savingConsumer === group.consumerNo ? 'Saving…' : 'Save selection'}
              </button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>KEEP</th>
                    <th>ROW ID</th>
                    <th>ZONE</th>
                    <th>PLOT NO.</th>
                    <th>METER SERIAL</th>
                    <th>PREVIOUS READING</th>
                    <th>CURRENT READING</th>
                    <th>READING DATE</th>
                    <th>STATUS</th>
                    <th>REMARK</th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <input
                          type="radio"
                          name={`consumer-${group.consumerNo}`}
                          aria-label={`Keep row ${row.id} for consumer ${group.consumerNo}`}
                          checked={selectedRowId === row.id}
                          onChange={() => setChoices((current) => ({
                            ...current,
                            [group.consumerNo]: row.id,
                          }))}
                        />
                      </td>
                      <td>{row.id}</td>
                      <td>{displayValue(row.zoneCode)}</td>
                      <td>{displayValue(row.plotNo)}</td>
                      <td>{displayValue(row.meterSerial)}</td>
                      <td>{displayValue(row.previousReading)}</td>
                      <td>{displayValue(row.excelCurrentReading)}</td>
                      <td>{displayValue(row.excelReadingDate)}</td>
                      <td>{displayValue(row.meterStatus)}</td>
                      <td className="meter-remark">{displayValue(row.remark)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )
      })}
    </WorkspaceLayout>
  )
}

export default MonthlyDuplicateReviewPage
