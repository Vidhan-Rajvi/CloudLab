import { useEffect, useState } from 'react'
import {
  compareWhatIfScenario,
  controlSimulationSession,
  startSimulationSession,
} from '../services/api'

function SimulationPanel({
  isOpen,
  designId,
  designName,
  nodes,
  edges,
  simulationSession,
  onSimulationChange,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('controls')
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [sourceNodeId, setSourceNodeId] = useState('')
  const [targetNodeId, setTargetNodeId] = useState('')
  const [scenarioName, setScenarioName] = useState('Database Failure Test')
  const [whatIfNodeId, setWhatIfNodeId] = useState('')
  const [whatIfState, setWhatIfState] = useState('FAILED')
  const [whatIfEdgeId, setWhatIfEdgeId] = useState('')
  const [whatIfResult, setWhatIfResult] = useState(null)

  useEffect(() => {
    const validIds = new Set(nodes.map((n) => n.id))
    if (nodes.length >= 2) {
      setSourceNodeId((prev) => (prev && validIds.has(prev) ? prev : nodes[0].id))
      setTargetNodeId((prev) =>
        prev && validIds.has(prev) ? prev : nodes[nodes.length - 1].id,
      )
    } else if (nodes.length === 1) {
      setSourceNodeId((prev) => (prev && validIds.has(prev) ? prev : nodes[0].id))
    }
    if (nodes.length >= 1) {
      setWhatIfNodeId((prev) =>
        prev && validIds.has(prev) ? prev : nodes[nodes.length - 1].id,
      )
    }
  }, [nodes])

  if (!isOpen) return null

  const lifecycle = simulationSession?.lifecycle_state || 'idle'
  const evaluation = simulationSession?.evaluation || null
  const analytics = evaluation?.analytics || null
  const isPaused = lifecycle === 'paused'
  const isActive = lifecycle === 'running' || lifecycle === 'paused'

  const handleStartSimulation = async () => {
    if (!nodes.length) {
      setErrorMsg('Canvas is empty. Add or load an architecture before starting a simulation.')
      return
    }
    setBusy(true)
    setErrorMsg('')
    try {
      const session = await startSimulationSession({
        design_id: designId || null,
        design_name: designName || 'Untitled Architecture',
        nodes,
        edges,
        mode: 'full',
        source_node_id: sourceNodeId || null,
        target_node_id: targetNodeId || null,
      })
      onSimulationChange(session)
    } catch (err) {
      setErrorMsg(err.message || 'Failed to start simulation.')
    } finally {
      setBusy(false)
    }
  }

  const handleLifecycleOrMutation = async (payload) => {
    if (!simulationSession?.simulation_id) return
    setBusy(true)
    setErrorMsg('')
    try {
      const updated = await controlSimulationSession(
        simulationSession.simulation_id,
        payload,
      )
      onSimulationChange(updated)
    } catch (err) {
      setErrorMsg(err.message || 'Simulation action failed.')
    } finally {
      setBusy(false)
    }
  }

  const handleStopSimulation = async () => {
    if (!simulationSession?.simulation_id) {
      onSimulationChange(null)
      return
    }
    await handleLifecycleOrMutation({ action: 'stop' })
  }

  const handleRunWhatIf = async (e) => {
    e.preventDefault()
    if (!nodes.length) {
      setErrorMsg('Add resources to the canvas before running a What-If scenario.')
      return
    }
    setBusy(true)
    setErrorMsg('')
    try {
      const overrides = whatIfNodeId ? { [whatIfNodeId]: whatIfState } : {}
      const disabledEdges = whatIfEdgeId ? [whatIfEdgeId] : []
      const result = await compareWhatIfScenario({
        design_id: designId || null,
        design_name: designName || 'Untitled Architecture',
        nodes,
        edges,
        scenario_name: scenarioName.trim() || 'What-If Scenario',
        state_overrides: overrides,
        disabled_edge_ids: disabledEdges,
        source_node_id: sourceNodeId || null,
        target_node_id: targetNodeId || null,
      })
      setWhatIfResult(result)
    } catch (err) {
      setErrorMsg(err.message || 'Failed to execute What-If comparison.')
    } finally {
      setBusy(false)
    }
  }

  const handleExportReport = () => {
    if (!simulationSession) return
    const report = {
      exported_at: new Date().toISOString(),
      platform: 'CloudLab Infrastructure Simulation Engine (Phase 10)',
      note: 'All states and paths are simulated and do not alter saved designs or live infrastructure.',
      simulation: simulationSession,
      what_if_comparison: whatIfResult,
    }
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `cloudlab-simulation-report-${simulationSession.simulation_id}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <aside className="simulation-drawer" aria-label="Infrastructure Simulation Engine">
      <div className="config-panel-header">
        <div>
          <span className="config-eyebrow">
            PHASE 10 · INTERACTIVE SIMULATION STUDIO
          </span>
          <h3>Simulation Engine</h3>
        </div>
        <button
          type="button"
          className="config-close-btn"
          onClick={onClose}
          aria-label="Close simulation panel"
        >
          ✕
        </button>
      </div>

      <div className="sim-lifecycle-bar">
        <div className="sim-status-group">
          <span className={`sim-lifecycle-pill ${lifecycle}`}>
            {lifecycle.toUpperCase()}
          </span>
          {evaluation && (
            <span className={`sim-health-pill ${evaluation.overall_health.toLowerCase()}`}>
              {evaluation.overall_health}
            </span>
          )}
        </div>

        <div className="sim-control-buttons">
          <button
            type="button"
            className="canvas-action primary"
            disabled={busy}
            onClick={handleStartSimulation}
          >
            {isActive ? 'Restart' : 'Start Simulation'}
          </button>

          {isActive && (
            <>
              <button
                type="button"
                className="canvas-action secondary"
                disabled={busy}
                onClick={() =>
                  handleLifecycleOrMutation({ action: isPaused ? 'resume' : 'pause' })
                }
              >
                {isPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                className="canvas-action danger"
                disabled={busy}
                onClick={handleStopSimulation}
              >
                Stop
              </button>
            </>
          )}
        </div>
      </div>

      {errorMsg && <div className="modal-error-banner">{errorMsg}</div>}

      <div className="sim-tabs">
        <button
          type="button"
          className={activeTab === 'controls' ? 'active' : ''}
          onClick={() => setActiveTab('controls')}
        >
          Traffic &amp; States
        </button>
        <button
          type="button"
          className={activeTab === 'whatif' ? 'active' : ''}
          onClick={() => setActiveTab('whatif')}
        >
          What-If Scenarios
        </button>
        <button
          type="button"
          className={activeTab === 'analytics' ? 'active' : ''}
          onClick={() => setActiveTab('analytics')}
        >
          Analytics &amp; Logs
        </button>
      </div>

      <div className="sim-drawer-body">
        {activeTab === 'controls' && (
          <>
            <div className="sim-card">
              <div className="share-list-title">
                1. Simulated Traffic &amp; Data Path Tracer
              </div>
              <div className="sim-two-col">
                <label className="config-field">
                  <span>Source Resource</span>
                  <select
                    value={sourceNodeId}
                    onChange={(e) => setSourceNodeId(e.target.value)}
                  >
                    <option value="">Select source...</option>
                    {nodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.data?.label || n.id}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="config-field">
                  <span>Destination Resource</span>
                  <select
                    value={targetNodeId}
                    onChange={(e) => setTargetNodeId(e.target.value)}
                  >
                    <option value="">Select destination...</option>
                    {nodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.data?.label || n.id}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <button
                type="button"
                className="canvas-action secondary full-width"
                disabled={busy || !isActive || isPaused}
                onClick={() =>
                  handleLifecycleOrMutation({
                    action: 'trace_traffic',
                    source_node_id: sourceNodeId,
                    target_node_id: targetNodeId,
                  })
                }
              >
                Trace Simulated Request Path
              </button>

              {evaluation?.traffic_trace && (
                <div
                  className={`sim-trace-box ${evaluation.traffic_trace.status.toLowerCase()}`}
                >
                  <strong>
                    Traffic Result: {evaluation.traffic_trace.status}
                  </strong>
                  <p>{evaluation.traffic_trace.reason}</p>
                  {evaluation.traffic_trace.hops?.length > 0 && (
                    <div className="sim-hop-list">
                      {evaluation.traffic_trace.hops.map((hop) => (
                        <div key={hop.step} className="sim-hop-item">
                          Hop {hop.step}: {hop.from_label} → {hop.to_label} (
                          {hop.status})
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="sim-card">
              <div className="share-list-title">
                2. Resource States &amp; Failure / Recovery Injection
              </div>
              {!evaluation ? (
                <div className="empty-saved-state">
                  Click &ldquo;Start Simulation&rdquo; above to initialize isolated
                  resource states and failure controls.
                </div>
              ) : (
                <div className="sim-resource-list">
                  {evaluation.resource_states.map((res) => (
                    <div className="sim-resource-row" key={res.node_id}>
                      <div>
                        <strong>{res.label}</strong>
                        <span className={`sim-res-state ${res.state.toLowerCase()}`}>
                          {res.state}
                        </span>
                      </div>

                      <div className="sim-row-actions">
                        {res.healthy ? (
                          <>
                            <button
                              type="button"
                              className="canvas-action secondary"
                              disabled={busy || isPaused}
                              onClick={() =>
                                handleLifecycleOrMutation({
                                  action: 'fail_node',
                                  node_id: res.node_id,
                                  target_state: 'STOPPED',
                                })
                              }
                            >
                              Stop
                            </button>
                            <button
                              type="button"
                              className="canvas-action danger"
                              disabled={busy || isPaused}
                              onClick={() =>
                                handleLifecycleOrMutation({
                                  action: 'fail_node',
                                  node_id: res.node_id,
                                  target_state: 'FAILED',
                                })
                              }
                            >
                              Fail
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="canvas-action primary"
                            disabled={busy || isPaused}
                            onClick={() =>
                              handleLifecycleOrMutation({
                                action: 'recover_node',
                                node_id: res.node_id,
                              })
                            }
                          >
                            Recover
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {evaluation && evaluation.edge_results.length > 0 && (
              <div className="sim-card">
                <div className="share-list-title">
                  3. Network Links ({evaluation.edge_results.length})
                </div>
                <div className="sim-resource-list">
                  {evaluation.edge_results.map((edge) => (
                    <div className="sim-resource-row" key={edge.edge_id}>
                      <div>
                        <strong>
                          {edge.source_label} → {edge.target_label}
                        </strong>
                        <span
                          className={`sim-res-state ${edge.status.toLowerCase()}`}
                        >
                          {edge.status}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="canvas-action secondary"
                        disabled={busy || isPaused}
                        onClick={() =>
                          handleLifecycleOrMutation({
                            action:
                              edge.status === 'DISCONNECTED'
                                ? 'reconnect_edge'
                                : 'disconnect_edge',
                            edge_id: edge.edge_id,
                          })
                        }
                      >
                        {edge.status === 'DISCONNECTED' ? 'Reconnect' : 'Disconnect'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'whatif' && (
          <div className="sim-card">
            <div className="share-list-title">
              Isolated What-If Scenario Comparator
            </div>
            <form className="design-form" onSubmit={handleRunWhatIf}>
              <label className="config-field">
                <span>Scenario Name</span>
                <input
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                />
              </label>

              <div className="sim-two-col">
                <label className="config-field">
                  <span>Target Resource</span>
                  <select
                    value={whatIfNodeId}
                    onChange={(e) => setWhatIfNodeId(e.target.value)}
                  >
                    <option value="">None</option>
                    {nodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.data?.label || n.id}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="config-field">
                  <span>Simulated State</span>
                  <select
                    value={whatIfState}
                    onChange={(e) => setWhatIfState(e.target.value)}
                  >
                    <option value="FAILED">FAILED</option>
                    <option value="STOPPED">STOPPED</option>
                    <option value="UNREACHABLE">UNREACHABLE</option>
                    <option value="STARTING">STARTING</option>
                  </select>
                </label>
              </div>

              <label className="config-field">
                <span>Optional Link Disconnection</span>
                <select
                  value={whatIfEdgeId}
                  onChange={(e) => setWhatIfEdgeId(e.target.value)}
                >
                  <option value="">Keep all connections intact</option>
                  {edges.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.source} → {e.target}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="submit"
                className="canvas-action primary"
                disabled={busy}
              >
                {busy ? 'Comparing...' : 'Compare Baseline vs. Scenario'}
              </button>
            </form>

            {whatIfResult && (
              <div className="sim-whatif-results">
                <div className="sim-whatif-banner">
                  <strong>{whatIfResult.scenario_name}</strong>
                  <span>Impact: {whatIfResult.delta.health_transition}</span>
                </div>
                <div className="sim-compare-grid">
                  <div className="sim-compare-col">
                    <small>ORIGINAL BASELINE</small>
                    <strong>{whatIfResult.baseline.overall_health}</strong>
                    <span>
                      Healthy: {whatIfResult.baseline.analytics.connected_resources}/
                      {whatIfResult.baseline.analytics.total_resources}
                    </span>
                  </div>
                  <div className="sim-compare-col modified">
                    <small>MODIFIED SCENARIO</small>
                    <strong>{whatIfResult.scenario.overall_health}</strong>
                    <span>
                      Healthy: {whatIfResult.scenario.analytics.connected_resources}/
                      {whatIfResult.scenario.analytics.total_resources}
                    </span>
                  </div>
                </div>
                <p className="sim-summary-text">{whatIfResult.scenario.summary}</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="sim-card">
            <div className="deploy-detail-header">
              <div className="share-list-title">
                Simulation Summary &amp; Analytics
              </div>
              <button
                type="button"
                className="canvas-action secondary"
                disabled={!simulationSession}
                onClick={handleExportReport}
              >
                Export Report (JSON)
              </button>
            </div>

            {!analytics ? (
              <div className="empty-saved-state">
                Run a simulation first to view resource metrics, connection
                statistics, and execution logs.
              </div>
            ) : (
              <>
                <div className="sim-metrics-grid">
                  <div className="sim-metric-tile">
                    <span>Resources</span>
                    <strong>{analytics.total_resources}</strong>
                  </div>
                  <div className="sim-metric-tile ok">
                    <span>Connected</span>
                    <strong>{analytics.connected_resources}</strong>
                  </div>
                  <div className="sim-metric-tile err">
                    <span>Failed / Unreachable</span>
                    <strong>{analytics.failed_resources}</strong>
                  </div>
                  <div className="sim-metric-tile">
                    <span>Active Links</span>
                    <strong>
                      {analytics.successful_connections}/{analytics.total_connections}
                    </strong>
                  </div>
                </div>

                <p className="sim-summary-text">
                  {evaluation.summary} (Simulated engine runtime:{' '}
                  {analytics.execution_time_ms} ms)
                </p>

                <div className="share-list-title">
                  Simulation Event Logs ({simulationSession.logs.length})
                </div>
                <div className="deploy-log-stream">
                  {simulationSession.logs.map((entry, idx) => (
                    <div
                      key={`${entry.timestamp}-${idx}`}
                      className={`deploy-log-line ${entry.level.toLowerCase()}`}
                    >
                      <span className="log-ts">
                        {new Date(entry.timestamp).toLocaleTimeString()}
                      </span>
                      <span className="log-step">[{entry.event}]</span>
                      <span>{entry.message}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}

export default SimulationPanel
