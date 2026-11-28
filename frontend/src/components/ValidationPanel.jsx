import { useMemo, useState } from 'react'

const SEVERITY_META = {
  error: { label: 'Error', icon: '✕' },
  warning: { label: 'Warning', icon: '!' },
  suggestion: { label: 'Suggestion', icon: '✦' },
}

function ValidationPanel({ result, onRevalidate, onFocusNode, onClose }) {
  const [filter, setFilter] = useState('all')

  const filteredIssues = useMemo(() => {
    if (!result?.issues) return []
    if (filter === 'all') return result.issues
    return result.issues.filter((issue) => issue.severity === filter)
  }, [filter, result])

  if (!result) return null

  const { isValid, summary, issues, checkedAt } = result

  return (
    <aside className="validation-panel" aria-label="Infrastructure validation results">
      <div className="validation-panel-header">
        <div>
          <span className="config-eyebrow">DESIGN VALIDATION ENGINE</span>
          <div className="validation-title-row">
            <h3>Validation Report</h3>
            <span className={`validation-overall-badge ${isValid ? 'valid' : 'invalid'}`}>
              {isValid ? 'Valid Architecture' : 'Issues Found'}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="config-close-btn"
          onClick={onClose}
          aria-label="Close validation panel"
        >
          ✕
        </button>
      </div>

      <div className="validation-summary-grid">
        <div className="validation-stat-card passed">
          <strong>{summary.passedChecks}</strong>
          <span>Passed</span>
        </div>
        <div className="validation-stat-card error">
          <strong>{summary.errors}</strong>
          <span>Errors</span>
        </div>
        <div className="validation-stat-card warning">
          <strong>{summary.warnings}</strong>
          <span>Warnings</span>
        </div>
        <div className="validation-stat-card suggestion">
          <strong>{summary.suggestions}</strong>
          <span>Tips</span>
        </div>
      </div>

      <div className="validation-toolbar">
        <div className="validation-filters" role="tablist" aria-label="Filter validation issues">
          {[
            { id: 'all', label: `All (${issues.length})` },
            { id: 'error', label: `Errors (${summary.errors})` },
            { id: 'warning', label: `Warnings (${summary.warnings})` },
            { id: 'suggestion', label: `Tips (${summary.suggestions})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`validation-filter-btn ${filter === tab.id ? 'active' : ''}`}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="canvas-action secondary"
          onClick={onRevalidate}
        >
          Revalidate
        </button>
      </div>

      <div className="validation-issues-list">
        {filteredIssues.length === 0 ? (
          <div className="validation-empty">
            <span className="validation-empty-icon">✓</span>
            <strong>
              {issues.length === 0
                ? 'All architecture checks passed!'
                : 'No issues in this category'}
            </strong>
            <small>
              {issues.length === 0
                ? `Completed ${summary.totalChecks} checks with zero errors or warnings.`
                : 'Switch filter tabs above to inspect other validation findings.'}
            </small>
          </div>
        ) : (
          filteredIssues.map((issue) => {
            const meta = SEVERITY_META[issue.severity] || SEVERITY_META.suggestion
            return (
              <article
                key={issue.id}
                className={`validation-issue-card ${issue.severity}`}
              >
                <div className="validation-issue-top">
                  <span className={`validation-severity-pill ${issue.severity}`}>
                    {meta.icon} {meta.label}
                  </span>
                  <span className="validation-category-tag">{issue.category}</span>
                </div>

                <strong>{issue.title}</strong>
                <p>{issue.message}</p>

                {issue.nodeId && (
                  <div className="validation-issue-footer">
                    <span className="validation-node-ref">
                      Resource: {issue.nodeLabel || issue.nodeId}
                    </span>
                    <button
                      type="button"
                      className="validation-locate-btn"
                      onClick={() => onFocusNode(issue.nodeId)}
                    >
                      Locate on Canvas →
                    </button>
                  </div>
                )}
              </article>
            )
          })
        )}
      </div>

      <div className="validation-panel-footer">
        <span>{summary.totalChecks} total checks</span>
        <span>Checked {new Date(checkedAt).toLocaleTimeString()}</span>
      </div>
    </aside>
  )
}

export default ValidationPanel
