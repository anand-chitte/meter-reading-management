import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import WorkspaceLayout from '../components/WorkspaceLayout'
import { createArea, fetchAreas, fetchDivisions, updateArea } from '../services/organizationApi'
import type { Area, Division } from '../types/organization'
import { getErrorMessage } from '../utils/errors'

function AreaPage() {
  const [divisions, setDivisions] = useState<Division[]>([])
  const [selectedDivision, setSelectedDivision] = useState('')
  const [areas, setAreas] = useState<Area[]>([])
  const [areaCode, setAreaCode] = useState('')
  const [areaName, setAreaName] = useState('')
  const [editingCode, setEditingCode] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loadingDivisions, setLoadingDivisions] = useState(true)
  const [loadingAreas, setLoadingAreas] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void fetchDivisions()
      .then((items) => {
        setDivisions(items)
        if (items.length > 0) {
          setLoadingAreas(true)
          setSelectedDivision(items[0].divisionCode)
        }
      })
      .catch((requestError: unknown) => setError(getErrorMessage(requestError)))
      .finally(() => setLoadingDivisions(false))
  }, [])

  useEffect(() => {
    if (!selectedDivision) return
    let active = true
    void fetchAreas(selectedDivision)
      .then((items) => {
        if (active) setAreas(items)
      })
      .catch((requestError: unknown) => {
        if (active) setError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoadingAreas(false)
      })
    return () => {
      active = false
    }
  }, [selectedDivision])

  function resetForm() {
    setEditingCode(null)
    setAreaCode('')
    setAreaName('')
  }

  function editArea(area: Area) {
    setEditingCode(area.areaCode)
    setAreaCode(area.areaCode)
    setAreaName(area.areaName)
    setNotice('')
    setError('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedDivision) {
      setError('Create a division before adding an area.')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')
    const area = {
      divisionCode: selectedDivision,
      areaCode: areaCode.trim(),
      areaName: areaName.trim(),
    }

    try {
      if (editingCode) {
        await updateArea(selectedDivision, editingCode, area)
      } else {
        await createArea(area)
      }
      setAreas(await fetchAreas(selectedDivision))
      setNotice(editingCode ? 'Area updated successfully.' : 'Area created successfully.')
      resetForm()
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <WorkspaceLayout onError={setError}>
      <div className="page-heading">
        <div>
          <span className="eyebrow">ORGANIZATION</span>
          <h1>Areas</h1>
          <p>Manage the areas assigned to each division.</p>
        </div>
        <div className="summary-card">
          <span className="summary-icon">⌖</span>
          <span><strong>{areas.length}</strong><small>{areas.length === 1 ? 'area' : 'areas'} in this division</small></span>
        </div>
      </div>

      {error && <div className="notice-error workspace-notice" role="alert">{error}</div>}
      {notice && <div className="notice-success workspace-notice">{notice}</div>}

      <div className="area-toolbar card">
        <label className="field area-division-select">
          <span>Division</span>
          <select
            value={selectedDivision}
            onChange={(event) => {
              setSelectedDivision(event.target.value)
              setAreas([])
              setLoadingAreas(true)
              resetForm()
              setNotice('')
              setError('')
            }}
            disabled={loadingDivisions || divisions.length === 0}
          >
            {loadingDivisions && <option value="">Loading divisions…</option>}
            {!loadingDivisions && divisions.length === 0 && <option value="">No divisions available</option>}
            {divisions.map((division) => (
              <option key={division.divisionCode} value={division.divisionCode}>
                {division.divisionName} ({division.divisionCode})
              </option>
            ))}
          </select>
        </label>
        {divisions.length === 0 && !loadingDivisions && (
          <Link className="text-button" to="/divisions">Create a division first →</Link>
        )}
      </div>

      <div className="division-layout">
        <section className="card division-list">
          <div className="card-heading">
            <div><h2>Areas in this division</h2><p>{divisions.find((division) => division.divisionCode === selectedDivision)?.divisionName || 'Select a division to view its areas'}</p></div>
            <span className="count-pill">{areas.length}</span>
          </div>
          {loadingAreas ? (
            <div className="empty-state">Loading areas…</div>
          ) : areas.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">⌖</span>
              <strong>No areas yet</strong>
              <span>Add the first area for this division.</span>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>AREA</th><th>CODE</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>{areas.map((area) => (
                  <tr key={`${area.divisionCode}-${area.areaCode}`}>
                    <td><span className="division-symbol">⌖</span><strong>{area.areaName}</strong></td>
                    <td><span className="code-pill">{area.areaCode}</span></td>
                    <td className="action-cell"><button className="text-button" type="button" onClick={() => editArea(area)}>Edit</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card division-form-card">
          <div className="card-heading">
            <div><h2>{editingCode ? 'Edit area' : 'Add an area'}</h2><p>{editingCode ? 'Update this area’s name.' : 'Add an area to the selected division.'}</p></div>
          </div>
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field">
              <span>Area name</span>
              <input value={areaName} onChange={(event) => setAreaName(event.target.value)} placeholder="e.g. Riverside" required />
            </label>
            <label className="field">
              <span>Area code</span>
              <input value={areaCode} onChange={(event) => setAreaCode(event.target.value)} placeholder="e.g. RIV-01" disabled={Boolean(editingCode)} required />
              <small>{editingCode ? 'The area code cannot be changed.' : 'Use a unique code within this division.'}</small>
            </label>
            <div className="form-actions">
              {editingCode && <button className="button button-secondary" type="button" onClick={resetForm}>Cancel</button>}
              <button className="button button-primary" disabled={saving || !selectedDivision} type="submit">{saving ? 'Saving…' : editingCode ? 'Save changes' : 'Add area'}</button>
            </div>
          </form>
        </section>
      </div>
    </WorkspaceLayout>
  )
}

export default AreaPage
