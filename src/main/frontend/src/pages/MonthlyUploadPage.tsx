import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, FormEvent } from 'react'
import { Link } from 'react-router'
import WorkspaceLayout from '../components/WorkspaceLayout'
import { uploadMonthlyFiles } from '../services/organizationApi'
import type { MonthlyUploadResult } from '../types/organization'
import { getErrorMessage } from '../utils/errors'

const MAX_REQUEST_SIZE = 5 * 1024 * 1024
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function formatFileSize(size: number) {
  return size < 1024 * 1024
    ? `${Math.max(1, Math.round(size / 1024))} KB`
    : `${(size / (1024 * 1024)).toFixed(2)} MB`
}

function MonthlyUploadPage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [results, setResults] = useState<MonthlyUploadResult[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)

  function addFiles(newFiles: FileList | File[]) {
    setError('')
    setNotice('')
    setResults([])
    const incoming = Array.from(newFiles)
    const unsupported = incoming.find((file) => !/\.(xlsx|xls)$/i.test(file.name))
    if (unsupported) {
      setError(`${unsupported.name} is not an Excel file. Choose .xlsx or .xls files.`)
      return
    }

    const combined = [...files]
    for (const file of incoming) {
      if (!combined.some((selected) => selected.name === file.name && selected.size === file.size && selected.lastModified === file.lastModified)) {
        combined.push(file)
      }
    }

    const totalSize = combined.reduce((total, file) => total + file.size, 0)
    if (totalSize > MAX_REQUEST_SIZE) {
      setError('The selected files exceed the 5 MB request limit. Remove a file or select a smaller batch.')
      return
    }
    setFiles(combined)
  }

  function handleFileSelection(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addFiles(event.target.files)
    event.target.value = ''
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    addFiles(event.dataTransfer.files)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (files.length === 0) {
      setError('Select at least one Excel file to upload.')
      return
    }

    setUploading(true)
    setError('')
    setNotice('')
    setResults([])
    try {
      const uploaded = await uploadMonthlyFiles(files)
      setResults(uploaded)
      setFiles([])
      setNotice(`${uploaded.length} monthly ${uploaded.length === 1 ? 'file was' : 'files were'} uploaded successfully.`)
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setUploading(false)
    }
  }

  return (
    <WorkspaceLayout onError={setError}>
      <div className="page-heading">
        <div>
          <span className="eyebrow">METER DATA</span>
          <h1>Monthly upload</h1>
          <p>Import monthly meter readings from Excel workbooks.</p>
        </div>
        <div className="summary-card">
          <span className="summary-icon">⇧</span>
          <span><strong>{results.reduce((total, result) => total + result.recordCount, 0)}</strong><small>records imported</small></span>
        </div>
      </div>

      {error && <div className="notice-error workspace-notice" role="alert">{error}</div>}
      {notice && <div className="notice-success workspace-notice">{notice}</div>}

      <div className="upload-layout">
        <section className="card upload-card">
          <div className="card-heading">
            <div><h2>Select monthly workbooks</h2><p>Upload one or more Excel files in a single batch.</p></div>
          </div>
          <form onSubmit={handleSubmit}>
            <div
              className={`upload-dropzone${dragging ? ' upload-dropzone-active' : ''}`}
              onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <span className="upload-icon" aria-hidden="true">⇧</span>
              <strong>Drop Excel files here</strong>
              <span>or choose files from your device</span>
              <button className="button button-secondary" type="button" onClick={() => inputRef.current?.click()}>
                Browse files
              </button>
              <input
                ref={inputRef}
                className="sr-only"
                type="file"
                accept=".xlsx,.xls"
                multiple
                onChange={handleFileSelection}
                aria-label="Select monthly Excel files"
              />
              <small>Excel workbooks (.xlsx, .xls) · 5 MB maximum per request</small>
            </div>

            {files.length > 0 && (
              <div className="upload-file-list">
                <div className="upload-file-heading">
                  <strong>Selected files</strong>
                  <span>{files.length} {files.length === 1 ? 'file' : 'files'} · {formatFileSize(files.reduce((total, file) => total + file.size, 0))}</span>
                </div>
                {files.map((file) => (
                  <div className="upload-file-row" key={`${file.name}-${file.size}-${file.lastModified}`}>
                    <span className="upload-file-type">XLS</span>
                    <span className="upload-file-info"><strong>{file.name}</strong><small>{formatFileSize(file.size)}</small></span>
                    <button
                      className="text-button"
                      type="button"
                      disabled={uploading}
                      onClick={() => setFiles((current) => current.filter((selected) => selected !== file))}
                      aria-label={`Remove ${file.name}`}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="upload-footer">
              <span>Uploads are validated and saved together as one batch.</span>
              <button className="button button-primary" disabled={uploading || files.length === 0} type="submit">
                {uploading ? 'Uploading…' : `Upload ${files.length || ''} ${files.length === 1 ? 'file' : 'files'}`}
              </button>
            </div>
          </form>
        </section>

        <aside className="card upload-guidance">
          <div className="card-heading"><div><h2>Workbook requirements</h2><p>Check these before uploading.</p></div></div>
          <div className="guidance-content">
            <div className="guidance-item"><span className="guidance-number">01</span><p>Use an <strong>.xlsx</strong> or <strong>.xls</strong> workbook with the meter data on the first worksheet.</p></div>
            <div className="guidance-item"><span className="guidance-number">02</span><p>Include the required billing, consumer, zone, and meter columns: <strong>Bill Month, Bill Year, Consumer No, Consumer Name, Zone Id, Meter Serial Id, Previous Reading, Previous Date, Current Reading, Meter reading date, Meter Status, Meter Status Type, Remark, A/c divn, Area code, Plot number, Meter Size.</strong></p></div>
            <div className="guidance-item"><span className="guidance-number">03</span><p>Every data row in a workbook must use the same billing month, year, division code, and area code. Those codes must match an existing area.</p></div>
            <div className="guidance-item"><span className="guidance-number">04</span><p>Only one file per area and billing month can be included in a batch. The total request limit is 5 MB.</p></div>
          </div>
        </aside>
      </div>

      {results.length > 0 && (
        <section className="card upload-results">
          <div className="card-heading">
            <div><h2>Upload results</h2><p>Monthly records successfully imported.</p></div>
            <span className="count-pill">{results.length}</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>FILE</th><th>AREA ID</th><th>BILLING PERIOD</th><th>RECORDS</th><th>ACTION</th></tr></thead>
              <tbody>{results.map((result) => (
                <tr key={result.uploadId}>
                  <td><strong>{result.fileName}</strong></td>
                  <td><span className="code-pill">{result.areaId}</span></td>
                  <td>{MONTHS[result.month - 1] ?? result.month} {result.year}</td>
                  <td><strong>{result.recordCount.toLocaleString()}</strong></td>
                  <td>
                    <Link className="text-button" to={`/monthly-uploads/${result.uploadId}/review`}>
                      Continue workflow
                    </Link>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
    </WorkspaceLayout>
  )
}

export default MonthlyUploadPage
