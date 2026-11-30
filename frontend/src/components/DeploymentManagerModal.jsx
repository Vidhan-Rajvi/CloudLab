import { useCallback, useEffect, useState } from 'react'
import {
  approveDeploymentJob,
  cancelDeploymentJob,
  createDeploymentRequest,
  fetchDeploymentById,
  fetchDeployments,
  rejectDeploymentJob,
  retryDeploymentJob,
} from '../services/api'

function DeploymentManagerModal({
  isOpen,
  designId,
  designName,
  validationResult,
  onClose,
}) {
  const [deployments, setDeployments] = useState([])
  const [activeJob, setActiveJob] = useState(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [confirmPlanChecked, setConfirmPlanChecked] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const validationErrors = validationResult?.summary?.errors || 0
  const validationWarnings = validationResult?.summary?.warnings || 0

  const loadDeployments = useCallback(async () => {
    if (!designId) return
    setLoading(true)
    try {
      const list = await fetchDeployments(designId)
      setDeployments(list)
      if (list.length > 0) {
        setActiveJob((prev) => {
          if (!prev) return list[0]
          return list.find((item) => item.id === prev.id) || list[0]
        })
      } else {
        setActiveJob(null)
      }
    } catch (err) {
      setErrorMessage(err.message || 'Unable to load deployment jobs.')
    } finally {
      setLoading(false)
    }
  }, [designId])

  useEffect(() => {
    if (isOpen && designId) {
      setErrorMessage('')
      setConfirmPlanChecked(false)
      loadDeployments()
    }
  }, [designId, isOpen, loadDeployments])

  // Poll active queued/running job every 1.2s until terminal status
  useEffect(() => {
    if (!isOpen || !activeJob) return
    if (!['queued', 'running'].includes(activeJob.status)) return

    const timer = window.setInterval(() => {
      fetchDeploymentById(activeJob.id)
        .then((fresh) => {
          setActiveJob(fresh)
          setDeployments((prev) =>
            prev.map((item) => (item.id === fresh.id ? fresh : item)),
          )
        })
        .catch(() => {})
    }, 1200)

    return () => window.clearInterval(timer)
  }, [activeJob, isOpen])

  if (!isOpen || !designId) return null

  const handlePrepareDeployment = async () => {
    setSubmitting(true)
    setErrorMessage('')
    setConfirmPlanChecked(false)
    try {
      const idempotencyKey = `deploy-${designId}-${Date.now()}`
      const created = await createDeploymentRequest({
        design_id: designId,
        provider: 'docker',
        idempotency_key: idempotencyKey,
        validation_summary: validationResult?.summary || null,
      })
      setActiveJob(created)
      await loadDeployments()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to prepare deployment plan.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleApprove = async () => {
    if (!activeJob) return
    setActionBusy(true)
    setErrorMessage('')
    try {
      const updated = await approveDeploymentJob(activeJob.id, {
        confirm_plan: true,
        simulate_failure: false,
      })
      setActiveJob(updated)
      await loadDeployments()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to approve deployment.')
    } finally {
      setActionBusy(false)
    }
  }

  const handleReject = async () => {
    if (!activeJob) return
    setActionBusy(true)
    setErrorMessage('')
    try {
      const updated = await rejectDeploymentJob(activeJob.id)
      setActiveJob(updated)
      await loadDeployments()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to reject deployment.')
    } finally {
      setActionBusy(false)
    }
  }

  const handleCancel = async () => {
    if (!activeJob) return
    setActionBusy(true)
    setErrorMessage('')
    try {
      const updated = await cancelDeploymentJob(activeJob.id)
      setActiveJob(updated)
      await loadDeployments()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to cancel deployment.')
    } finally {
      setActionBusy(false)
    }
  }

  const handleRetry = async () => {
    if (!activeJob) return
    setActionBusy(true)
    setErrorMessage('')
    try {
      const updated = await retryDeploymentJob(activeJob.id)
      setActiveJob(updated)
      await loadDeployments()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to retry deployment.')
    } finally {
      setActionBusy(false)
    }
  }

  const services = activeJob?.approved_spec?.services || []

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="design-modal deployment-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Controlled Deployment Engine"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="design-modal-header">
          <div>
            <span className="config-eyebrow">
              CONTROLLED DOCKER DEPLOYMENT ENGINE
            </span>
            <h3>Deploy &ldquo;{designName}&rdquo;</h3>
          </div>
          <button
            type="button"
            className="config-close-btn"
            onClick={onClose}
            aria-label="Close deployment dialog"
          >
            ✕
          </button>
        </div>

        <div className="deploy-readiness-bar">
          <div>
            <strong>Readiness Gate:</strong>{' '}
            {validationErrors > 0 ? (
              <span className="deploy-gate-error">
                Blocked ({validationErrors} validation error
                {validationErrors === 1 ? '' : 's'})
              </span>
            ) : (
              <span className="deploy-gate-ok">
                Ready ({validationWarnings} warning
                {validationWarnings === 1 ? '' : 's'})
              </span>
            )}
          </div>

          <button
            type="button"
            className="canvas-action primary"
            disabled={submitting || validationErrors > 0}
            onClick={handlePrepareDeployment}
          >
            {submitting ? 'Preparing Plan...' : '+ Prepare Deployment Plan'}
          </button>
        </div>

        {errorMessage && (
          <div className="modal-error-banner">{errorMessage}</div>
        )}

        <div className="deploy-modal-grid">
          <div className="deploy-jobs-sidebar">
            <div className="share-list-title">
              Deployment Jobs ({deployments.length})
            </div>

            {loading ? (
              <div className="empty-saved-state">Loading jobs...</div>
            ) : deployments.length === 0 ? (
              <div className="empty-saved-state">
                No deployment jobs yet. Click &ldquo;Prepare Deployment Plan&rdquo;
                above to generate a reviewed Docker execution plan.
              </div>
            ) : (
              <div className="saved-design-list">
                {deployments.map((job) => (
                  <button
                    type="button"
                    key={job.id}
                    className={`saved-design-item deploy-job-card ${
                      activeJob?.id === job.id ? 'active' : ''
                    }`}
                    onClick={() => setActiveJob(job)}
                  >
                    <div className="saved-design-meta">
                      <div className="saved-design-title-row">
                        <strong>Job #{job.id}</strong>
                        <span className={`deploy-status-pill ${job.status}`}>
                          {job.status.replace('_', ' ').toUpperCase()}
                        </span>
                      </div>
                      <small>
                        Provider: {job.provider} ·{' '}
                        {new Date(job.created_at).toLocaleTimeString()}
                      </small>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="deploy-job-detail">
            {!activeJob ? (
              <div className="empty-saved-state">
                Select or prepare a deployment job to inspect its approved
                container specification, security policy, and live execution
                logs.
              </div>
            ) : (
              <>
                <div className="deploy-detail-header">
                  <div>
                    <strong>
                      Deployment Job #{activeJob.id} ·{' '}
                      {activeJob.status.replace('_', ' ').toUpperCase()}
                    </strong>
                    <small>
                      Created {new Date(activeJob.created_at).toLocaleString()}
                      {activeJob.completed_at
                        ? ` · Completed ${new Date(activeJob.completed_at).toLocaleString()}`
                        : ''}
                    </small>
                  </div>

                  <div className="saved-design-actions">
                    {['pending_approval', 'queued'].includes(
                      activeJob.status,
                    ) && (
                      <button
                        type="button"
                        className="canvas-action secondary"
                        disabled={actionBusy}
                        onClick={handleCancel}
                      >
                        Cancel
                      </button>
                    )}

                    {['failed', 'cancelled'].includes(activeJob.status) && (
                      <button
                        type="button"
                        className="canvas-action primary"
                        disabled={actionBusy}
                        onClick={handleRetry}
                      >
                        Retry Job
                      </button>
                    )}
                  </div>
                </div>

                <div className="deploy-spec-box">
                  <div className="share-list-title">
                    Approved Container Plan ({services.length} isolated
                    resources · non-privileged · 0.5 vCPU / 256MB cap)
                  </div>
                  <div className="deploy-service-chips">
                    {services.map((svc) => (
                      <span className="design-id-pill" key={svc.node_id}>
                        {svc.order}. {svc.label} ({svc.image})
                      </span>
                    ))}
                  </div>
                </div>

                {activeJob.status === 'pending_approval' && (
                  <div className="deploy-approval-box">
                    <label className="deploy-confirm-check">
                      <input
                        type="checkbox"
                        checked={confirmPlanChecked}
                        onChange={(e) =>
                          setConfirmPlanChecked(e.target.checked)
                        }
                      />
                      <span>
                        I have reviewed the validation status and approve
                        queuing this controlled Docker deployment job.
                      </span>
                    </label>

                    <div className="config-actions">
                      <button
                        type="button"
                        className="canvas-action danger"
                        disabled={actionBusy}
                        onClick={handleReject}
                      >
                        Reject Plan
                      </button>
                      <button
                        type="button"
                        className="canvas-action primary"
                        disabled={actionBusy || !confirmPlanChecked}
                        onClick={handleApprove}
                      >
                        {actionBusy
                          ? 'Queuing...'
                          : 'Approve & Queue Deployment'}
                      </button>
                    </div>
                  </div>
                )}

                {activeJob.error_message && (
                  <div className="modal-error-banner">
                    {activeJob.error_message}
                  </div>
                )}

                <div className="deploy-logs-box">
                  <div className="share-list-title">
                    Execution Logs ({(activeJob.logs || []).length})
                  </div>
                  <div className="deploy-log-stream">
                    {(activeJob.logs || []).map((entry, idx) => (
                      <div
                        className={`deploy-log-line ${entry.level?.toLowerCase() || 'info'}`}
                        key={`${entry.timestamp}-${idx}`}
                      >
                        <span className="log-ts">
                          {new Date(entry.timestamp).toLocaleTimeString()}
                        </span>
                        <span className="log-step">[{entry.step}]</span>
                        <span>{entry.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default DeploymentManagerModal
