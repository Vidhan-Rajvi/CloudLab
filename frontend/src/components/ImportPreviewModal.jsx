import './ImportPreviewModal.css'

function ImportPreviewModal({
  result,
  fileName,
  onConfirm,
  onCancel,
  importing = false,
}) {
  if (!result) return null

  const architecture = result.architecture
  const errors = result.errors || []
  const warnings = result.warnings || []
  const canImport = result.valid && Boolean(architecture)

  return (
    <div
      className="import-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="import-modal">
        <header className="import-modal-header">
          <div>
            <span className="config-eyebrow">ARCHITECTURE IMPORT</span>
            <h2 id="import-modal-title">Import Preview</h2>
            <p>Review the architecture before applying it to your canvas.</p>
          </div>

          <button
            type="button"
            className="config-close-btn"
            onClick={onCancel}
            disabled={importing}
            aria-label="Close import preview"
          >
            ✕
          </button>
        </header>

        <div className="import-modal-body">
          <div className="import-file-info">
            <span className="import-file-icon">JSON</span>
            <div>
              <strong>{fileName || 'Architecture file'}</strong>
              <small>CloudLab architecture document</small>
            </div>
          </div>

          {architecture && (
            <>
              <section className="import-design-info">
                <span className="config-eyebrow">DESIGN INFORMATION</span>
                <h3>{architecture.name}</h3>
                <p>
                  {architecture.description || 'No description provided.'}
                </p>
              </section>

              <div className="import-stat-grid">
                <div className="import-stat">
                  <strong>{architecture.nodes.length}</strong>
                  <span>Components</span>
                </div>

                <div className="import-stat">
                  <strong>{architecture.edges.length}</strong>
                  <span>Connections</span>
                </div>
              </div>
            </>
          )}

          <section className="import-validation-section">
            <div className="import-section-heading">
              <h3>Validation results</h3>
              <span className={canImport ? 'import-valid' : 'import-invalid'}>
                {canImport ? 'Valid architecture' : 'Import blocked'}
              </span>
            </div>

            {errors.length > 0 && (
              <div className="import-issue-group error">
                <strong>{errors.length} error(s)</strong>
                <ul>
                  {errors.map((issue, index) => (
                    <li key={`${issue.code || 'error'}-${index}`}>
                      {issue.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {warnings.length > 0 && (
              <div className="import-issue-group warning">
                <strong>{warnings.length} warning(s)</strong>
                <ul>
                  {warnings.map((issue, index) => (
                    <li key={`${issue.code || 'warning'}-${index}`}>
                      {issue.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {errors.length === 0 && warnings.length === 0 && (
              <p className="import-clean-message">
                No validation issues were found.
              </p>
            )}
          </section>

          <div className="import-safety-note">
            <strong>Safe import</strong>
            <p>
              Confirming will replace the current canvas with an unsaved
              architecture draft. Your existing saved designs in PostgreSQL
              will not be modified.
            </p>
          </div>
        </div>

        <footer className="import-modal-actions">
          <button
            type="button"
            className="canvas-action secondary"
            onClick={onCancel}
            disabled={importing}
          >
            Cancel
          </button>

          <button
            type="button"
            className="canvas-action primary"
            onClick={onConfirm}
            disabled={!canImport || importing}
          >
            {importing ? 'Importing...' : 'Confirm Import'}
          </button>
        </footer>
      </div>
    </div>
  )
}

export default ImportPreviewModal
