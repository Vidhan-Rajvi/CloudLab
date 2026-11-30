import { useMemo, useState } from 'react'
import {
  compareArchitectureImprovement,
  runInfrastructureAnalysis,
} from '../services/api'

const REGIONS = [
  { id: 'us-east-1', label: 'US East (N. Virginia)' },
  { id: 'us-west-2', label: 'US West (Oregon)' },
  { id: 'eu-west-1', label: 'Europe (Ireland)' },
  { id: 'eu-central-1', label: 'Europe (Frankfurt)' },
  { id: 'ap-south-1', label: 'Asia Pacific (Mumbai)' },
  { id: 'ap-southeast-1', label: 'Asia Pacific (Singapore)' },
]

function AnalysisPanel({
  isOpen,
  designId,
  designName,
  nodes,
  edges,
  simulationSession,
  onApplyProposedDraft,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('overview')
  const [targetRegion, setTargetRegion] = useState('us-east-1')
  const [domainFilter, setDomainFilter] = useState('all')
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [report, setReport] = useState(null)
  const [whatIfComparison, setWhatIfComparison] = useState(null)

  const filteredFindings = useMemo(() => {
    if (!report?.findings) return []
    if (domainFilter === 'all') return report.findings
    return report.findings.filter((f) => f.domain === domainFilter)
  }, [domainFilter, report])

  if (!isOpen) return null

  const handleRunAnalysis = async () => {
    if (!nodes.length) {
      setErrorMsg('Canvas is empty. Add resources or load a design before running analysis.')
      return
    }
    setBusy(true)
    setErrorMsg('')
    try {
      const data = await runInfrastructureAnalysis({
        design_id: designId || null,
        design_name: designName || 'Untitled Architecture',
        nodes,
        edges,
        simulation_id: simulationSession?.simulation_id || null,
        simulation_evaluation: simulationSession?.evaluation || null,
        target_region: targetRegion,
        include_ai: true,
      })
      setReport(data)
    } catch (err) {
      setErrorMsg(err.message || 'Infrastructure analysis failed.')
    } finally {
      setBusy(false)
    }
  }

  const handleCompareUpgrade = async () => {
    if (!nodes.length) {
      setErrorMsg('Add resources to the canvas before running a What-If improvement comparison.')
      return
    }
    setBusy(true)
    setErrorMsg('')
    try {
      const result = await compareArchitectureImprovement({
        design_id: designId || null,
        design_name: designName || 'Untitled Architecture',
        nodes,
        edges,
        improvement_id: 'auto_ha_hardening',
        target_region: targetRegion,
      })
      setWhatIfComparison(result)
    } catch (err) {
      setErrorMsg(err.message || 'What-If comparison failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <aside className="simulation-drawer analysis-drawer" aria-label="AI Infrastructure Analysis Studio">
      <div className="config-panel-header">
        <div>
          <span className="config-eyebrow">PHASE 11 · INTELLIGENT ANALYSIS STUDIO</span>
          <h3>Architecture &amp; AI Advisor</h3>
        </div>
        <button
          type="button"
          className="config-close-btn"
          onClick={onClose}
          aria-label="Close analysis panel"
        >
          ✕
        </button>
      </div>

      <div className="sim-lifecycle-bar">
        <div className="sim-status-group">
          {report ? (
            <>
              <span className={`analysis-grade-pill ${report.readiness_grade.toLowerCase()}`}>
                Score: {report.readiness_score}/100
              </span>
              <span className="sim-lifecycle-pill running">
                {report.readiness_grade.replace('_', ' ')}
              </span>
            </>
          ) : (
            <span className="sim-lifecycle-pill idle">READY TO ANALYZE</span>
          )}
        </div>

        <div className="sim-control-buttons">
          <select
            className="analysis-region-select"
            value={targetRegion}
            onChange={(e) => setTargetRegion(e.target.value)}
            aria-label="Pricing and analysis region"
          >
            {REGIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="canvas-action primary"
            disabled={busy}
            onClick={handleRunAnalysis}
          >
            {busy ? 'Analyzing...' : report ? 'Re-Analyze' : 'Run Analysis'}
          </button>
        </div>
      </div>

      {errorMsg && <div className="modal-error-banner">{errorMsg}</div>}

      <div className="sim-tabs">
        <button
          type="button"
          className={activeTab === 'overview' ? 'active' : ''}
          onClick={() => setActiveTab('overview')}
        >
          AI Insights
        </button>
        <button
          type="button"
          className={activeTab === 'findings' ? 'active' : ''}
          onClick={() => setActiveTab('findings')}
        >
          Findings {report ? `(${report.total_findings})` : ''}
        </button>
        <button
          type="button"
          className={activeTab === 'cost' ? 'active' : ''}
          onClick={() => setActiveTab('cost')}
        >
          Cost Estimate
        </button>
        <button
          type="button"
          className={activeTab === 'whatif' ? 'active' : ''}
          onClick={() => setActiveTab('whatif')}
        >
          What-If Upgrade
        </button>
      </div>

      <div className="sim-drawer-body">
        {activeTab === 'overview' && (
          <>
            {!report ? (
              <div className="empty-saved-state">
                Click &ldquo;Run Analysis&rdquo; above to evaluate topology, simulation health, security risks, scalability bottlenecks, and estimated monthly cost.
              </div>
            ) : (
              <>
                <div className="sim-card">
                  <div className="share-list-title">Executive Architecture Summary</div>
                  <p className="sim-summary-text">
                    {report.ai_recommendations.executive_summary}
                  </p>
                  <div className="analysis-meta-row">
                    <span>Pattern: <strong>{report.topology.pattern}</strong></span>
                    <span>Sim Health: <strong>{report.simulation.overall_health}</strong></span>
                  </div>
                  {report.ai_recommendations.fallback_used && (
                    <div className="analysis-fallback-note">
                      ℹ {report.ai_recommendations.fallback_reason}
                    </div>
                  )}
                </div>

                <div className="sim-metrics-grid">
                  <div className="sim-metric-tile err">
                    <span>Critical / High</span>
                    <strong>
                      {report.severity_counts.critical + report.severity_counts.high}
                    </strong>
                  </div>
                  <div className="sim-metric-tile">
                    <span>Medium / Low</span>
                    <strong>
                      {report.severity_counts.medium + report.severity_counts.low}
                    </strong>
                  </div>
                  <div className="sim-metric-tile ok">
                    <span>Est. Monthly</span>
                    <strong>
                      ${report.cost_estimate.estimated_monthly_total_usd.toFixed(2)}
                    </strong>
                  </div>
                  <div className="sim-metric-tile">
                    <span>Runtime</span>
                    <strong>{report.execution_time_ms} ms</strong>
                  </div>
                </div>

                <div className="sim-card">
                  <div className="share-list-title">Prioritized Action Plan</div>
                  <div className="sim-resource-list">
                    {report.ai_recommendations.prioritized_actions.map((act, idx) => (
                      <div key={idx} className="analysis-action-card">
                        <div className="analysis-finding-top">
                          <span className={`analysis-sev-pill ${act.priority.toLowerCase()}`}>
                            {act.priority}
                          </span>
                          <strong>{act.title}</strong>
                        </div>
                        <p>{act.impact}</p>
                        {act.rationale && <small>{act.rationale}</small>}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {activeTab === 'findings' && (
          <div className="sim-card">
            <div className="analysis-filter-row">
              {['all', 'security', 'reliability', 'performance', 'architecture', 'simulation'].map((dom) => (
                <button
                  key={dom}
                  type="button"
                  className={`validation-filter-btn ${domainFilter === dom ? 'active' : ''}`}
                  onClick={() => setDomainFilter(dom)}
                >
                  {dom.toUpperCase()}
                </button>
              ))}
            </div>

            {!report ? (
              <div className="empty-saved-state">
                Run analysis first to inspect deterministic findings across security, reliability, and performance.
              </div>
            ) : filteredFindings.length === 0 ? (
              <div className="empty-saved-state">
                No findings in this category.
              </div>
            ) : (
              <div className="sim-resource-list">
                {filteredFindings.map((item) => (
                  <div key={item.id} className={`analysis-finding-card ${item.severity}`}>
                    <div className="analysis-finding-top">
                      <span className={`analysis-sev-pill ${item.severity}`}>
                        {item.severity.toUpperCase()}
                      </span>
                      <span className="validation-category-tag">{item.domain}</span>
                    </div>
                    <strong>{item.title}</strong>
                    <p>{item.explanation}</p>
                    {item.affected_resources?.length > 0 && (
                      <div className="analysis-affected">
                        Affected: {item.affected_resources.join(', ')}
                      </div>
                    )}
                    <div className="analysis-rec-box">
                      <strong>Recommended Fix:</strong> {item.recommendation}
                    </div>
                    <small className="analysis-limitation">
                      Scope &amp; Limitation: {item.limitations}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'cost' && (
          <div className="sim-card">
            {!report ? (
              <div className="empty-saved-state">
                Run analysis first to generate a transparent resource-by-resource monthly cost estimate.
              </div>
            ) : (
              <>
                <div className="analysis-cost-banner">
                  <div>
                    <small>ESTIMATED MONTHLY BASELINE ({report.cost_estimate.region})</small>
                    <strong>
                      ${report.cost_estimate.estimated_monthly_total_usd.toFixed(2)} {report.cost_estimate.currency}/mo
                    </strong>
                  </div>
                  <div>
                    <small>ESTIMATED ANNUAL</small>
                    <strong>${report.cost_estimate.estimated_annual_total_usd.toFixed(2)}/yr</strong>
                  </div>
                </div>

                <p className="analysis-disclaimer">
                  {report.cost_estimate.disclaimer} ({report.cost_estimate.pricing_basis_date})
                </p>

                <div className="share-list-title">Resource Cost Breakdown</div>
                <div className="sim-resource-list">
                  {report.cost_estimate.line_items.map((item) => (
                    <div key={item.node_id} className="analysis-cost-row">
                      <div>
                        <strong>{item.label}</strong>
                        <small>{item.unit_basis} — {item.notes}</small>
                      </div>
                      <span className="analysis-cost-amount">
                        ${item.estimated_monthly_usd.toFixed(2)}/mo
                      </span>
                    </div>
                  ))}
                </div>

                {report.cost_estimate.optimization_opportunities?.length > 0 && (
                  <>
                    <div className="share-list-title" style={{ marginTop: '12px' }}>
                      Potential Optimisation Opportunities
                    </div>
                    <div className="sim-resource-list">
                      {report.cost_estimate.optimization_opportunities.map((opt, idx) => (
                        <div key={idx} className="analysis-action-card">
                          <div className="analysis-finding-top">
                            <strong>{opt.title}</strong>
                            <span className="analysis-cost-amount">
                              Save ~${opt.estimated_monthly_savings_usd.toFixed(2)}/mo
                            </span>
                          </div>
                          <small>{opt.assumption}</small>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'whatif' && (
          <div className="sim-card">
            <div className="share-list-title">
              Proposed High-Availability &amp; Security Upgrade Comparator
            </div>
            <p className="sim-summary-text">
              Simulates adding Multi-AZ database failover, load-balanced compute redundancy, enforced security groups, and backup storage without modifying your saved design.
            </p>
            <button
              type="button"
              className="canvas-action primary full-width"
              disabled={busy}
              onClick={handleCompareUpgrade}
            >
              {busy ? 'Evaluating Proposed Upgrade...' : 'Compare Original vs. HA Hardened Draft'}
            </button>

            {whatIfComparison && (
              <div className="sim-whatif-results">
                <div className="sim-whatif-banner">
                  <strong>{whatIfComparison.proposed_title}</strong>
                  <span>
                    Score: {whatIfComparison.baseline.readiness_score} →{' '}
                    {whatIfComparison.proposed.readiness_score} (
                    {whatIfComparison.delta.score_change >= 0 ? '+' : ''}
                    {whatIfComparison.delta.score_change})
                  </span>
                </div>

                <div className="sim-compare-grid">
                  <div className="sim-compare-col">
                    <small>CURRENT DESIGN</small>
                    <strong>{whatIfComparison.baseline.readiness_score}/100</strong>
                    <span>Nodes: {whatIfComparison.baseline.node_count}</span>
                    <span>
                      Single-Compute Outage:{' '}
                      {whatIfComparison.baseline.single_compute_outage_health}
                    </span>
                    <span>
                      Est. Cost: ${whatIfComparison.baseline.estimated_monthly_usd.toFixed(2)}/mo
                    </span>
                  </div>

                  <div className="sim-compare-col modified">
                    <small>PROPOSED HA UPGRADE</small>
                    <strong>{whatIfComparison.proposed.readiness_score}/100</strong>
                    <span>Nodes: {whatIfComparison.proposed.node_count}</span>
                    <span>
                      Single-Compute Outage:{' '}
                      {whatIfComparison.proposed.single_compute_outage_health}
                    </span>
                    <span>
                      Est. Cost: ${whatIfComparison.proposed.estimated_monthly_usd.toFixed(2)}/mo
                    </span>
                  </div>
                </div>

                <p className="sim-summary-text">{whatIfComparison.change_summary}</p>

                <button
                  type="button"
                  className="canvas-action secondary full-width"
                  onClick={() => onApplyProposedDraft(whatIfComparison.proposed_draft)}
                >
                  Load Proposed Upgrade as Separate Unsaved Draft
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}

export default AnalysisPanel
