import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import WorkspaceLayout from '../components/WorkspaceLayout'
import {
  createZone,
  fetchAreas,
  fetchDivisions,
  fetchZones,
  updateZone,
} from '../services/organizationApi'
import type { Area, Division, Zone } from '../types/organization'
import { getErrorMessage } from '../utils/errors'

function ZonePage() {
  const [divisions, setDivisions] = useState<Division[]>([])
  const [selectedDivision, setSelectedDivision] = useState('')
  const [areas, setAreas] = useState<Area[]>([])
  const [selectedAreaId, setSelectedAreaId] = useState<number | null>(null)
  const [zones, setZones] = useState<Zone[]>([])
  const [zoneCode, setZoneCode] = useState('')
  const [zoneName, setZoneName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loadingDivisions, setLoadingDivisions] = useState(true)
  const [loadingAreas, setLoadingAreas] = useState(false)
  const [loadingZones, setLoadingZones] = useState(false)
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
        if (!active) return
        setAreas(items)
        setZones([])
        setSelectedAreaId(items[0]?.areaId ?? null)
        setLoadingZones(items.length > 0)
      })
      .catch((requestError: unknown) => {
        if (active) {
          setAreas([])
          setSelectedAreaId(null)
          setLoadingZones(false)
          setError(getErrorMessage(requestError))
        }
      })
      .finally(() => {
        if (active) setLoadingAreas(false)
      })
    return () => {
      active = false
    }
  }, [selectedDivision])

  useEffect(() => {
    if (selectedAreaId === null) return
    let active = true
    void fetchZones(selectedAreaId)
      .then((items) => {
        if (active) setZones(items)
      })
      .catch((requestError: unknown) => {
        if (active) setError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoadingZones(false)
      })
    return () => {
      active = false
    }
  }, [selectedAreaId])

  function resetForm() {
    setEditingId(null)
    setZoneCode('')
    setZoneName('')
  }

  function editZone(zone: Zone) {
    setEditingId(zone.id)
    setZoneCode(zone.zoneCode)
    setZoneName(zone.zoneName ?? '')
    setNotice('')
    setError('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (selectedAreaId === null) {
      setError('Create an area before adding a zone.')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')
    const zone = {
      areaId: selectedAreaId,
      zoneCode: zoneCode.trim(),
      zoneName: zoneName.trim(),
    }

    try {
      if (editingId !== null) {
        await updateZone(editingId, zone)
      } else {
        await createZone(zone)
      }
      setZones(await fetchZones(selectedAreaId))
      setNotice(editingId !== null ? 'Zone updated successfully.' : 'Zone created successfully.')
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
          <h1>Zones</h1>
          <p>Manage the zones assigned to each area.</p>
        </div>
        <div className="summary-card">
          <span className="summary-icon">⌖</span>
          <span><strong>{zones.length}</strong><small>{zones.length === 1 ? 'zone' : 'zones'} in this area</small></span>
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
              setZones([])
              setSelectedAreaId(null)
              setLoadingAreas(true)
              setLoadingZones(false)
              resetForm()
              setError('')
              setNotice('')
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
        <label className="field area-division-select">
          <span>Area</span>
          <select
            value={selectedAreaId ?? ''}
            onChange={(event) => {
              const areaId = event.target.value ? Number(event.target.value) : null
              setSelectedAreaId(areaId)
              setZones([])
              setLoadingZones(areaId !== null)
              resetForm()
              setError('')
              setNotice('')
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
        {!loadingDivisions && divisions.length === 0 && (
          <Link className="text-button" to="/divisions">Create a division first →</Link>
        )}
        {!loadingAreas && selectedDivision && areas.length === 0 && (
          <Link className="text-button" to="/areas">Create an area first →</Link>
        )}
      </div>

      <div className="division-layout">
        <section className="card division-list">
          <div className="card-heading">
            <div>
              <h2>Zones in this area</h2>
              <p>{areas.find((area) => area.areaId === selectedAreaId)?.areaName || 'Select an area to view its zones'}</p>
            </div>
            <span className="count-pill">{zones.length}</span>
          </div>
          {loadingZones ? (
            <div className="empty-state">Loading zones…</div>
          ) : zones.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">⌖</span>
              <strong>No zones yet</strong>
              <span>Add the first zone for this area.</span>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>ZONE</th><th>CODE</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>{zones.map((zone) => (
                  <tr key={zone.id}>
                    <td><span className="division-symbol">⌖</span><strong>{zone.zoneName || 'Unnamed zone'}</strong></td>
                    <td><span className="code-pill">{zone.zoneCode}</span></td>
                    <td className="action-cell"><button className="text-button" type="button" onClick={() => editZone(zone)}>Edit</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card division-form-card">
          <div className="card-heading">
            <div><h2>{editingId !== null ? 'Edit zone' : 'Add a zone'}</h2><p>{editingId !== null ? 'Update this zone’s details.' : 'Add a zone to the selected area.'}</p></div>
          </div>
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field">
              <span>Zone name</span>
              <input value={zoneName} onChange={(event) => setZoneName(event.target.value)} placeholder="e.g. Central Zone" />
            </label>
            <label className="field">
              <span>Zone code</span>
              <input value={zoneCode} onChange={(event) => setZoneCode(event.target.value)} placeholder="e.g. CZ-01" required />
              <small>Use a unique code within this area.</small>
            </label>
            <div className="form-actions">
              {editingId !== null && <button className="button button-secondary" type="button" onClick={resetForm}>Cancel</button>}
              <button className="button button-primary" disabled={saving || selectedAreaId === null} type="submit">{saving ? 'Saving…' : editingId !== null ? 'Save changes' : 'Add zone'}</button>
            </div>
          </form>
        </section>
      </div>
    </WorkspaceLayout>
  )
}

export default ZonePage
