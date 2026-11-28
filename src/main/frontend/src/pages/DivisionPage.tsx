import { useEffect, useState, type FormEvent } from 'react'
import { createDivision, fetchDivisions, updateDivision } from '../services/organizationApi'
import type { Division } from '../types/organization'
import { getErrorMessage } from '../utils/errors'
import WorkspaceLayout from '../components/WorkspaceLayout'

function DivisionPage() {
  const [divisions, setDivisions] = useState<Division[]>([])
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [editingCode, setEditingCode] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void fetchDivisions()
      .then(setDivisions)
      .catch((requestError: unknown) => setError(getErrorMessage(requestError)))
      .finally(() => setLoading(false))
  }, [])

  function resetForm() {
    setEditingCode(null)
    setCode('')
    setName('')
  }

  function editDivision(division: Division) {
    setEditingCode(division.divisionCode)
    setCode(division.divisionCode)
    setName(division.divisionName)
    setNotice('')
    setError('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    const division = { divisionCode: code.trim(), divisionName: name.trim() }

    try {
      if (editingCode) {
        await updateDivision(editingCode, division)
      } else {
        await createDivision(division)
      }
      setDivisions(await fetchDivisions())
      setNotice(editingCode ? 'Division updated successfully.' : 'Division created successfully.')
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
          <h1>Divisions</h1>
          <p>Manage the operational divisions in your organization.</p>
        </div>
        <div className="summary-card">
          <span className="summary-icon">▦</span>
          <span><strong>{divisions.length}</strong><small>{divisions.length === 1 ? 'division' : 'divisions'} in your workspace</small></span>
        </div>
      </div>

      {error && <div className="notice-error workspace-notice" role="alert">{error}</div>}
      {notice && <div className="notice-success workspace-notice">{notice}</div>}

      <div className="division-layout">
        <section className="card division-list">
          <div className="card-heading">
            <div><h2>All divisions</h2><p>Your organization’s operational units</p></div>
            <span className="count-pill">{divisions.length}</span>
          </div>
          {loading ? (
            <div className="empty-state">Loading divisions…</div>
          ) : divisions.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">▦</span>
              <strong>No divisions yet</strong>
              <span>Create your first division to get started.</span>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>DIVISION</th><th>CODE</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>{divisions.map((division) => (
                  <tr key={division.divisionCode}>
                    <td><span className="division-symbol">▦</span><strong>{division.divisionName}</strong></td>
                    <td><span className="code-pill">{division.divisionCode}</span></td>
                    <td className="action-cell"><button className="text-button" type="button" onClick={() => editDivision(division)}>Edit</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card division-form-card">
          <div className="card-heading">
            <div><h2>{editingCode ? 'Edit division' : 'Add a division'}</h2><p>{editingCode ? 'Update this division’s details.' : 'Add an operational unit to your organization.'}</p></div>
          </div>
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field">
              <span>Division name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. North District" required />
            </label>
            <label className="field">
              <span>Division code</span>
              <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="e.g. NORTH-01" disabled={Boolean(editingCode)} required />
              <small>{editingCode ? 'The division code cannot be changed.' : 'Use a unique code for this division.'}</small>
            </label>
            <div className="form-actions">
              {editingCode && <button className="button button-secondary" type="button" onClick={resetForm}>Cancel</button>}
              <button className="button button-primary" disabled={saving} type="submit">{saving ? 'Saving…' : editingCode ? 'Save changes' : 'Add division'}</button>
            </div>
          </form>
        </section>
      </div>
    </WorkspaceLayout>
  )
}

export default DivisionPage
