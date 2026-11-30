function DesignHistoryPanel({
  isOpen,
  historyState,
  onUndo,
  onRedo,
  onJumpTo,
  onClose,
}) {
  if (!isOpen || !historyState) return null

  const past = historyState.past || []
  const present = historyState.present
  const future = historyState.future || []

  const timeline = [
    ...past.map((entry, idx) => ({
      entry,
      index: idx,
      status: 'past',
    })),
    ...(present
      ? [{ entry: present, index: past.length, status: 'present' }]
      : []),
    ...future.map((entry, idx) => ({
      entry,
      index: past.length + 1 + idx,
      status: 'future',
    })),
  ].reverse()

  return (
    <div
      className="history-popover"
      role="dialog"
      aria-label="Design session history"
    >
      <div className="history-popover-header">
        <div>
          <span className="config-eyebrow">SESSION TIMELINE</span>
          <h4>Design History ({timeline.length})</h4>
        </div>

        <button
          type="button"
          className="config-close-btn"
          onClick={onClose}
          aria-label="Close history panel"
        >
          ✕
        </button>
      </div>

      <div className="history-popover-controls">
        <button
          type="button"
          className="canvas-action secondary"
          onClick={onUndo}
          disabled={past.length === 0}
        >
          ↶ Undo ({past.length})
        </button>
        <button
          type="button"
          className="canvas-action secondary"
          onClick={onRedo}
          disabled={future.length === 0}
        >
          ↷ Redo ({future.length})
        </button>
      </div>

      <div className="history-timeline-list">
        {timeline.map(({ entry, index, status }) => (
          <button
            key={entry.id}
            type="button"
            className={`history-item ${status}`}
            onClick={() => onJumpTo(index)}
          >
            <div className="history-item-top">
              <strong>{entry.label}</strong>
              <span className={`history-badge ${status}`}>
                {status === 'present'
                  ? 'Current'
                  : status === 'future'
                    ? 'Redo'
                    : 'Saved state'}
              </span>
            </div>
            <small>
              {entry.nodes.length} nodes · {entry.edges.length} links ·{' '}
              {new Date(entry.timestamp).toLocaleTimeString()}
            </small>
          </button>
        ))}
      </div>
    </div>
  )
}

export default DesignHistoryPanel
