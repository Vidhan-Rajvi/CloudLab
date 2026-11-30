function DraftRecoveryBanner({ draft, onRestore, onDiscard }) {
  if (!draft) return null

  const nodeCount = draft.nodes?.length || 0
  const edgeCount = draft.edges?.length || 0
  const formattedTime = draft.savedAt
    ? new Date(draft.savedAt).toLocaleString()
    : 'recently'

  return (
    <div
      className="draft-recovery-banner"
      role="region"
      aria-label="Unsaved architecture draft recovery"
    >
      <div className="draft-recovery-info">
        <span className="draft-recovery-badge">UNSAVED DRAFT FOUND</span>
        <div>
          <strong>
            Recover &ldquo;{draft.name}&rdquo; ({nodeCount} resource
            {nodeCount === 1 ? '' : 's'}, {edgeCount} connection
            {edgeCount === 1 ? '' : 's'})
          </strong>
          <small>
            Locally auto-saved {formattedTime}. Restoring loads this draft into
            your canvas without overwriting PostgreSQL records.
          </small>
        </div>
      </div>

      <div className="draft-recovery-actions">
        <button
          type="button"
          className="canvas-action secondary"
          onClick={onDiscard}
        >
          Discard
        </button>
        <button
          type="button"
          className="canvas-action primary"
          onClick={onRestore}
        >
          Restore Draft
        </button>
      </div>
    </div>
  )
}

export default DraftRecoveryBanner
