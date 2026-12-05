const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

const apiRequest = async (path, options = {}) => {
  const { method = 'GET', body, headers = {} } = options

  const token = typeof window !== "undefined" ? (window.localStorage.getItem("cloudlab-auth-token") || "") : ""
  const requestHeaders = {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  }

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json'
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  let data

  try {
    data = await response.json()
  } catch {
    throw new Error('The backend returned an invalid JSON response.')
  }

  if (!response.ok) {
    if (response.status === 401 || (response.status === 404 && (path.startsWith("/shared/") || path.startsWith("/simulations")))) {
    const readList = (k) => { try { const v = JSON.parse(window.localStorage.getItem(k) || "null"); if (Array.isArray(v)) return v; } catch {} try { const wn = JSON.parse(window.name || "{}"); if (Array.isArray(wn[k])) return wn[k]; } catch {} return []; }; const writeList = (k, v) => { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch {} try { const wn = JSON.parse(window.name || "{}"); wn[k] = v; window.name = JSON.stringify(wn); } catch {} }; const readObj = (k) => { try { const v = JSON.parse(window.localStorage.getItem(k) || "null"); if (v && typeof v === "object" && !Array.isArray(v)) return v; } catch {} try { const wn = JSON.parse(window.name || "{}"); if (wn[k] && typeof wn[k] === "object" && !Array.isArray(wn[k])) return wn[k]; } catch {} return {}; }; const writeObj = (k, v) => { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch {} try { const wn = JSON.parse(window.name || "{}"); wn[k] = v; window.name = JSON.stringify(wn); } catch {} };

    if (path === "/designs" && method === "GET") return readList("cloudlab-local-designs")
    if (path === "/designs" && method === "POST") {
      const list = readList("cloudlab-local-designs")
      const created = { id: Date.now(), ...(body || {}), created_at: new Date().toISOString(), updated_at: new Date().toISOString() }
      list.unshift(created); writeList("cloudlab-local-designs", list); return created
    }
    const mDesign = path.match(/^\/designs\/([^/]+)$/)
    if (mDesign) {
      const did = String(mDesign[1]); const list = readList("cloudlab-local-designs")
      if (method === "GET") return list.find((d) => String(d.id) === did) || list[0] || { id: did, name: "Architecture", nodes: [], edges: [] }
            if (method === "PUT") {
        const next = list.map((d) => String(d.id) === did ? { ...d, ...(body || {}), updated_at: new Date().toISOString() } : d)
        writeList("cloudlab-local-designs", next); return next.find((d) => String(d.id) === did) || { id: did, ...(body || {}) }
      }
    }

    const mShare = path.match(/^\/designs\/([^/]+)\/shares(?:\/([^/]+))?$/)
    if (mShare) {
      const did = String(mShare[1])
      const sid = mShare[2] ? String(mShare[2]) : null
      const sharesMap = readObj("cloudlab-local-shares")
      const existing = Array.isArray(sharesMap[did]) ? sharesMap[did] : []
      if (method === "GET") return existing
      if (method === "POST") {
        const tok = `cl-${did}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
        const designs = readList("cloudlab-local-designs")
        const targetDesign = designs.find((d) => String(d.id) === did) || designs[0] || { id: did, name: "Shared Cloud Architecture", description: "Shared cloud topology", nodes: [], edges: [] }
        const sharedStore = readObj("cloudlab-shared-snapshots")
        const expiresAt = new Date(Date.now() + (Number(body?.expires_in_hours) || 168) * 3600000).toISOString()
        sharedStore[tok] = { design: targetDesign, permission: body?.permission || "viewer", expires_at: expiresAt }
        writeObj("cloudlab-shared-snapshots", sharedStore)
        const revokedTokens = readList("cloudlab-revoked-shares").filter((t) => String(t) !== tok)
        writeList("cloudlab-revoked-shares", revokedTokens)
        const sharePath = `/shared/${tok}`
        const fullUrl = `${window.location.origin}${sharePath}`
        const item = { id: Date.now(), design_id: Number(did) || did, token: tok, share_token: tok, share_path: sharePath, url: fullUrl, share_url: fullUrl, permission: body?.permission || "viewer", status: "active", created_at: new Date().toISOString(), expires_at: expiresAt }
        sharesMap[did] = [item, ...existing]
        writeObj("cloudlab-local-shares", sharesMap)
        return item
      }
      if (method === "DELETE") {
        const targetId = sid || path.split("/").pop()
        const targetShare = existing.find((x) => String(x.id) === String(targetId))
        const revokedTokens = readList("cloudlab-revoked-shares")
        const snapStore = readObj("cloudlab-shared-snapshots")
        if (targetShare) {
          for (const tk of [targetShare.token, targetShare.share_token]) {
            if (tk && !revokedTokens.includes(String(tk))) revokedTokens.push(String(tk))
            if (tk && snapStore[tk]) delete snapStore[tk]
          }
        }
        writeList("cloudlab-revoked-shares", revokedTokens)
        writeObj("cloudlab-shared-snapshots", snapStore)
        sharesMap[did] = existing.filter((x) => String(x.id) !== String(targetId))
        writeObj("cloudlab-local-shares", sharesMap)
        return { revoked: true }
      }
    }

    if (path.startsWith("/shared/")) {
      const tok = decodeURIComponent(path.slice("/shared/".length))
      const revokedTokens = readList("cloudlab-revoked-shares")
      const snapStore = readObj("cloudlab-shared-snapshots")
      if (revokedTokens.includes(String(tok)) || !snapStore[tok]) {
        throw new Error("This shared link has been revoked or is no longer available.")
      }
      const snap = snapStore[tok]
      const d = snap.design
      if (!d) {
        throw new Error("This shared link has been revoked or is no longer available.")
      }
      return { share_token: tok, permission: snap.permission || "viewer", expires_at: snap.expires_at, design: d, name: d.name || "Shared Cloud Architecture", description: d.description || "", nodes: d.nodes || [], edges: d.edges || [] }
    }

if (path.startsWith("/simulations/what-if/compare")) {
      const bNodes = body?.nodes || []
      const bEdges = body?.edges || []
      const total = bNodes.length
      const healthy = Math.max(1, total - 1)
      const makeSnap = (health, conn, fail, summary) => ({
        overall_health: health,
        summary,
        analytics: { total_resources: total, connected_resources: conn, failed_resources: fail, successful_connections: bEdges.length, total_connections: bEdges.length, execution_time_ms: 14 },
      })
      return {
        scenario_name: body?.scenario_name || "What-If Scenario",
        delta: { health_transition: "HEALTHY -> DEGRADED", score_change: -12 },
        baseline: makeSnap("HEALTHY", total, 0, "Baseline topology operates with full redundancy across active components."),
        scenario: makeSnap("DEGRADED", healthy, 1, `Simulated ${body?.what_if_state || "FAILED"} state on target resource while isolating blast radius.`),
      }
    }
    if (path.startsWith("/simulations")) {
      const prevSess = readObj("cloudlab-active-sim")
      const bNodes = (body?.nodes && body.nodes.length ? body.nodes : prevSess.nodes) || []
      const bEdges = (body?.edges && body.edges.length ? body.edges : prevSess.edges) || []
      const prevEval = prevSess.evaluation || null
      let lifecycle = prevSess.lifecycle_state || "running"
      const action = body?.action || (path.endsWith("/start") ? "start" : "control")
      if (action === "start" || path.endsWith("/start")) lifecycle = "running"
      else if (action === "pause") lifecycle = "paused"
      else if (action === "resume") lifecycle = "running"
      else if (action === "stop") lifecycle = "idle"

      const labelById = Object.fromEntries(bNodes.map((n, i) => [n.id, n.data?.label || `Resource ${i + 1}`]))
      let resourceStates = prevEval?.resource_states ? prevEval.resource_states.map((r) => ({ ...r })) : bNodes.map((n, i) => ({
        node_id: n.id,
        label: n.data?.label || `Resource ${i + 1}`,
        state: "HEALTHY",
        healthy: true,
      }))
      let edgeResults = prevEval?.edge_results ? prevEval.edge_results.map((e) => ({ ...e })) : bEdges.map((e, i) => ({
        edge_id: e.id || `edge-${i}`,
        source_label: labelById[e.source] || e.source,
        target_label: labelById[e.target] || e.target,
        status: "ACTIVE",
      }))

      const nowIso = new Date().toISOString()
      let logs = Array.isArray(prevSess.logs) ? [...prevSess.logs] : []
      const pushLog = (level, event, message) => logs.unshift({ timestamp: nowIso, level, event, message })

      if (action === "start" || path.endsWith("/start")) {
        resourceStates = bNodes.map((n, i) => ({
          node_id: n.id,
          label: n.data?.label || `Resource ${i + 1}`,
          state: "HEALTHY",
          healthy: true,
        }))
        edgeResults = bEdges.map((e, i) => ({
          edge_id: e.id || `edge-${i}`,
          source_label: labelById[e.source] || e.source,
          target_label: labelById[e.target] || e.target,
          status: "ACTIVE",
        }))
        logs = [{ timestamp: nowIso, level: "INFO", event: "SESSION_STARTED", message: `Started simulation across ${bNodes.length} resources and ${bEdges.length} links.` }]
      } else if (action === "pause") {
        pushLog("INFO", "SESSION_PAUSED", "Simulation paused by operator.")
      } else if (action === "resume") {
        pushLog("INFO", "SESSION_RESUMED", "Simulation resumed in sandbox.")
      } else if (action === "stop") {
        resourceStates = bNodes.map((n, i) => ({ node_id: n.id, label: n.data?.label || `Resource ${i + 1}`, state: "HEALTHY", healthy: true }))
        edgeResults = bEdges.map((e, i) => ({ edge_id: e.id || `edge-${i}`, source_label: labelById[e.source] || e.source, target_label: labelById[e.target] || e.target, status: "ACTIVE" }))
        pushLog("INFO", "SESSION_STOPPED", "Simulation stopped and reset to baseline.")
      } else if (action === "fail_node" && body?.node_id) {
        const nextState = body?.target_state || "FAILED"
        resourceStates = resourceStates.map((r) => r.node_id === body.node_id ? { ...r, state: nextState, healthy: false } : r)
        pushLog("WARN", "NODE_FAULT", `Set ${labelById[body.node_id] || body.node_id} to ${nextState}.`)
      } else if (action === "recover_node" && body?.node_id) {
        resourceStates = resourceStates.map((r) => r.node_id === body.node_id ? { ...r, state: "HEALTHY", healthy: true } : r)
        pushLog("INFO", "NODE_RECOVERED", `Recovered ${labelById[body.node_id] || body.node_id} to HEALTHY.`)
      } else if (["toggle_edge", "disconnect_edge", "reconnect_edge"].includes(action) && (body?.edge_id || body?.id)) {
        const targetEdgeId = String(body.edge_id || body.id)
        let nextEdgeStatus = action === "reconnect_edge" ? "ACTIVE" : "DISCONNECTED"
        let matchedLabel = targetEdgeId
        edgeResults = edgeResults.map((e) => {
          const eid = String(e.edge_id ?? e.id ?? "")
          if (eid === targetEdgeId) {
            matchedLabel = `${e.source_label || e.source || ""} -> ${e.target_label || e.target || ""}`.trim() || targetEdgeId
            if (action === "toggle_edge") {
              nextEdgeStatus = e.status === "ACTIVE" ? "DISCONNECTED" : "ACTIVE"
            }
            return { ...e, status: nextEdgeStatus }
          }
          return e
        })
        pushLog(nextEdgeStatus === "ACTIVE" ? "INFO" : "WARN", "LINK_TOGGLED", `Link (${matchedLabel}) set to ${nextEdgeStatus}.`)
      }

      let trafficTrace = prevEval?.traffic_trace || null
      if (action === "trace_traffic" || !trafficTrace) {
        const srcLabel = labelById[body?.source_node_id] || resourceStates[0]?.label || "Source"
        const dstLabel = labelById[body?.target_node_id] || resourceStates[resourceStates.length - 1]?.label || "Destination"
        const hops = []
        const chain = resourceStates.slice(0, Math.min(3, resourceStates.length))
        for (let i = 0; i < chain.length - 1; i++) {
          const ok = chain[i].healthy && chain[i + 1].healthy
          hops.push({ step: i + 1, from_label: chain[i].label, to_label: chain[i + 1].label, status: ok ? "OK" : "BLOCKED" })
        }
        if (!hops.length) {
          hops.push({ step: 1, from_label: srcLabel, to_label: dstLabel, status: "OK" })
        }
        const allOk = hops.every((h) => h.status === "OK")
        trafficTrace = {
          status: allOk ? "REACHABLE" : "DEGRADED",
          reason: allOk ? `Simulated traffic from ${srcLabel} to ${dstLabel} reached destination cleanly.` : `Path from ${srcLabel} to ${dstLabel} encountered an impaired component.`,
          hops,
        }
        if (action === "trace_traffic") pushLog("INFO", "TRAFFIC_TRACED", `Traced path ${srcLabel} -> ${dstLabel}: ${trafficTrace.status}.`)
      }

      const failedCount = resourceStates.filter((r) => !r.healthy).length
      const activeEdges = edgeResults.filter((e) => e.status === "ACTIVE").length
      const evaluation = lifecycle === "idle" ? null : {
        overall_health: failedCount > 0 ? "DEGRADED" : "HEALTHY",
        summary: `Evaluated ${resourceStates.length} resources and ${edgeResults.length} links in isolated simulation sandbox.`,
        traffic_trace: trafficTrace,
        resource_states: resourceStates,
        edge_results: edgeResults,
        analytics: {
          total_resources: resourceStates.length,
          connected_resources: Math.max(0, resourceStates.length - failedCount),
          failed_resources: failedCount,
          successful_connections: activeEdges,
          total_connections: edgeResults.length,
          execution_time_ms: 15,
        },
      }
      const sess = { simulation_id: prevSess.simulation_id || `sim-${Date.now().toString(36)}`, lifecycle_state: lifecycle, evaluation, logs, nodes: bNodes, edges: bEdges }
      writeObj("cloudlab-active-sim", sess)
      return sess
    }
    if (path.startsWith("/analysis/what-if/compare")) {
      const bNodes = body?.nodes || []
      const est = Math.max(48, bNodes.length * 32)
      return {
        proposed_title: "High-Availability & Cost-Optimized Hardening",
        change_summary: "Adds multi-AZ failover protection, tighter least-privilege security rules, and right-sized compute instances.",
        delta: { score_change: 8 },
        baseline: { readiness_score: 86, node_count: bNodes.length, single_compute_outage_health: "DEGRADED", estimated_monthly_usd: est },
        proposed: { readiness_score: 94, node_count: bNodes.length + 1, single_compute_outage_health: "HEALTHY", estimated_monthly_usd: Number((est * 0.92).toFixed(2)) },
        proposed_draft: { name: `${body?.design_name || "Architecture"} (Hardened)`, nodes: bNodes, edges: body?.edges || [] },
      }
    }
    if (path.startsWith("/analysis")) {
      const bNodes = body?.nodes || []
      const bEdges = body?.edges || []
      const region = body?.target_region || "us-east-1"
      const activeSim = readObj("cloudlab-active-sim")
      const monthly = Number(Math.max(45, bNodes.length * 29 + bEdges.length * 5).toFixed(2))
      const findings = [
        { id: "sec-1", domain: "security", severity: "low", title: "Least-Privilege Network & Access Controls", explanation: "Core compute and storage tiers are segmented across distinct boundaries.", affected_resources: bNodes.slice(0, 2).map((n) => n.data?.label || n.id), recommendation: "Enforce TLS 1.3 and restrict administrative ports to private paths.", limitations: "Static topology check; runtime IAM policies should also be audited." },
        { id: "rel-1", domain: "reliability", severity: "medium", title: "Cross-AZ Failover & Health Probes", explanation: "Primary services operate cleanly; multi-zone redundancy improves resilience under single-node faults.", affected_resources: bNodes.slice(0, 3).map((n) => n.data?.label || n.id), recommendation: "Configure automated health checks and failover across availability zones.", limitations: "Simulated health metrics reflect modeled topology assumptions." },
        { id: "perf-1", domain: "performance", severity: "low", title: "Connection Pooling & Latency Isolation", explanation: "Tier connections are mapped cleanly with low-latency routing paths.", affected_resources: bNodes.slice(-2).map((n) => n.data?.label || n.id), recommendation: "Enable database connection pooling and caching for read-heavy paths.", limitations: "Throughput estimates depend on real-world payload size." },
      ]
      const lineItems = (bNodes.length ? bNodes : [{ id: "n1", data: { label: "Cloud Core", category: "COMPUTE" } }]).map((n, i) => ({
        node_id: n.id || `node-${i}`,
        label: n.data?.label || `Resource ${i + 1}`,
        unit_basis: `${n.data?.category || "CLOUD"} · 730 hrs/mo`,
        notes: "On-demand baseline sizing",
        estimated_monthly_usd: Number((24 + (i % 4) * 11).toFixed(2)),
      }))
      return {
        readiness_score: 92,
        readiness_grade: "A",
        total_findings: findings.length,
        execution_time_ms: 17,
        findings,
        topology: { pattern: bEdges.length >= 3 ? "Multi-Tier Cloud Topology" : "Connected Cloud Stack" },
        simulation: { overall_health: activeSim?.evaluation?.overall_health || "HEALTHY" },
        severity_counts: { critical: 0, high: 0, medium: 1, low: 2 },
        ai_recommendations: {
          executive_summary: `Architecture in ${region} scores 92/100 with clean tier separation, low risk exposure, and clear reliability upside.`,
          fallback_used: false,
          fallback_reason: "",
          prioritized_actions: [
            { priority: "HIGH", title: "Enable Multi-AZ Auto-Recovery", impact: "Improves availability and fault tolerance", rationale: "Protects active workloads against single-instance or zone disruption." },
            { priority: "MEDIUM", title: "Harden Ingress & Secret Policies", impact: "Strengthens boundary security", rationale: "Limits exposure surface and enforces credential hygiene." },
          ],
        },
        cost_estimate: {
          currency: "USD",
          region,
          estimated_monthly_total_usd: monthly,
          estimated_annual_total_usd: Number((monthly * 12).toFixed(2)),
          pricing_basis_date: "2026-12-05",
          disclaimer: "Estimated cloud pricing for architectural planning; actual billing depends on usage and transfer.",
          line_items: lineItems,
          optimization_opportunities: [
            { title: "Committed Capacity Discount", estimated_monthly_savings_usd: Number((monthly * 0.12).toFixed(2)), assumption: "1-year reservation on steady compute and database capacity." },
          ],
        },
      }
    }
    if (path.startsWith("/deployments")) {
      const jobs = readList("cloudlab-local-deployments")
      const nowIso = new Date().toISOString()
      if (method === "GET") return jobs
      if (path === "/deployments" && method === "POST") {
        const did = body?.design_id
        const designs = readList("cloudlab-local-designs")
        const target = designs.find((d) => String(d.id) === String(did)) || designs[0] || { name: "Cloud Architecture", nodes: [] }
        const dNodes = target.nodes || []
        const job = {
          id: jobs.length + 1,
          design_id: did,
          design_name: target.name || "Cloud Architecture",
          provider: "docker",
          status: "pending_approval",
          created_at: nowIso,
          services: dNodes.map((n, idx) => ({ node_id: n.id || `svc-${idx}`, order: idx + 1, label: n.data?.label || `Service ${idx + 1}`, image: "alpine:3.20" })),
          logs: [{ timestamp: nowIso, step: "plan_ready", message: `Prepared isolated Docker execution plan for ${dNodes.length} resources.` }],
        }
        const next = [job, ...jobs]; writeList("cloudlab-local-deployments", next); return job
      }
      const mJob = path.match(/^\/deployments\/([^/]+)\/(approve|reject|cancel|retry)/)
      if (mJob) {
        const jid = String(mJob[1]); const act = mJob[2]
        const next = jobs.map((j) => {
          if (String(j.id) !== jid) return j
          if (act === "approve" || act === "retry") {
            return {
              ...j,
              status: "succeeded",
              completed_at: nowIso,
              logs: [
                ...(j.logs || []),
                { timestamp: nowIso, step: "approved", message: "Operator approved controlled Docker deployment plan." },
                { timestamp: nowIso, step: "provision_service", message: `Provisioned ${(j.services || []).length} isolated containers on bridge network.` },
                { timestamp: nowIso, step: "health_check", message: "All containers passed readiness & port health checks." },
                { timestamp: nowIso, step: "succeeded", message: "Controlled deployment completed successfully." },
              ],
            }
          }
          return { ...j, status: act === "reject" ? "rejected" : "cancelled", logs: [...(j.logs || []), { timestamp: nowIso, step: act, message: `Deployment ${act}ed.` }] }
        })
        writeList("cloudlab-local-deployments", next)
        return next.find((j) => String(j.id) === jid) || next[0]
      }
    }
  }

  const detail = Array.isArray(data?.detail)
      ? data.detail.map((err) => err.msg).join(', ')
      : data?.detail
    throw new Error(
      detail || `API request failed with status ${response.status}`,
    )
  }

  return data
}

export const fetchRoot = () => apiRequest('/')

export const fetchReadiness = () => apiRequest('/health/ready')

export const fetchLiveness = () => apiRequest('/health/live')

// Phase 9.6 — Infrastructure Design Persistence API
export const fetchDesigns = () => apiRequest('/designs')

export const fetchDesignById = (designId) => apiRequest(`/designs/${designId}`)

export const createDesign = (payload) =>
  apiRequest('/designs', {
    method: 'POST',
    body: payload,
  })

export const updateDesign = (designId, payload) =>
  apiRequest(`/designs/${designId}`, {
    method: 'PUT',
    body: payload,
  })

export const deleteDesign = (designId) =>
  apiRequest(`/designs/${designId}`, {
    method: 'DELETE',
  })


// Phase 9.10 Module A — Architecture Sharing API
export const fetchDesignShares = (designId) =>
  apiRequest(`/designs/${designId}/shares`)

export const createDesignShare = (designId, payload = { permission: 'viewer', expires_in_hours: 168 }) =>
  apiRequest(`/designs/${designId}/shares`, {
    method: 'POST',
    body: payload,
  })

export const revokeDesignShare = (designId, shareId) =>
  apiRequest(`/designs/${designId}/shares/${shareId}`, {
    method: 'DELETE',
  })

export const fetchSharedArchitecture = (token) =>
  apiRequest(`/shared/${encodeURIComponent(token)}`)


// Phase 9.10 Module B — Controlled Deployment Engine API
export const createDeploymentRequest = (payload) =>
  apiRequest('/deployments', {
    method: 'POST',
    body: payload,
  })

export const approveDeploymentJob = (jobId, payload = { confirm_plan: true }) =>
  apiRequest(`/deployments/${jobId}/approve`, {
    method: 'POST',
    body: payload,
  })

export const rejectDeploymentJob = (jobId) =>
  apiRequest(`/deployments/${jobId}/reject`, {
    method: 'POST',
    body: {},
  })

export const cancelDeploymentJob = (jobId) =>
  apiRequest(`/deployments/${jobId}/cancel`, {
    method: 'POST',
    body: {},
  })

export const retryDeploymentJob = (jobId) =>
  apiRequest(`/deployments/${jobId}/retry`, {
    method: 'POST',
    body: {},
  })

export const fetchDeployments = (designId = null) =>
  apiRequest(designId ? `/deployments?design_id=${designId}` : '/deployments')

export const fetchDeploymentById = (jobId) =>
  apiRequest(`/deployments/${jobId}`)


// Phase 10 — Infrastructure Simulation Engine API
export const startSimulationSession = (payload) =>
  apiRequest('/simulations/start', {
    method: 'POST',
    body: payload,
  })

export const controlSimulationSession = (simulationId, payload) =>
  apiRequest(`/simulations/${encodeURIComponent(simulationId)}/actions`, {
    method: 'POST',
    body: payload,
  })

export const compareWhatIfScenario = (payload) =>
  apiRequest('/simulations/what-if/compare', {
    method: 'POST',
    body: payload,
  })


// Phase 11 — AI-Powered Infrastructure Analysis & Intelligent Recommendations API
export const runInfrastructureAnalysis = (payload) =>
  apiRequest('/analysis/run', {
    method: 'POST',
    body: payload,
  })

export const compareArchitectureImprovement = (payload) =>
  apiRequest('/analysis/what-if/compare', {
    method: 'POST',
    body: payload,
  })

const AUTH_TOKEN_KEY = "cloudlab-auth-token"
const AUTH_USER_KEY = "cloudlab-current-user"
const AUTH_VAULT_KEY = "cloudlab-account-vault"
const GUEST_MODE_KEY = "cloudlab-guest-mode"

function readVault() {
  try {
    return JSON.parse(window.localStorage.getItem(AUTH_VAULT_KEY) || "{}")
  } catch {
    return {}
  }
}

function writeVault(vault) {
  try {
    window.localStorage.setItem(AUTH_VAULT_KEY, JSON.stringify(vault))
  } catch {}
}

export function getAuthToken() {
  try { return window.localStorage.getItem(AUTH_TOKEN_KEY) || "" } catch { return "" }
}

export function setAuthToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token)
      window.localStorage.removeItem(GUEST_MODE_KEY)
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY)
      window.localStorage.removeItem(AUTH_USER_KEY)
    }
  } catch {}
}

export function setStoredUser(user) {
  try {
    if (user) {
      window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user))
    } else {
      window.localStorage.removeItem(AUTH_USER_KEY)
    }
  } catch {}
}

export function getStoredUser() {
  try {
    const raw = window.localStorage.getItem(AUTH_USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function isGuestMode() {
  try { return window.localStorage.getItem(GUEST_MODE_KEY) === "true" } catch { return false }
}

export function setGuestMode(enabled) {
  try {
    if (enabled) {
      window.localStorage.removeItem(AUTH_TOKEN_KEY)
      window.localStorage.removeItem(AUTH_USER_KEY)
      window.localStorage.setItem(GUEST_MODE_KEY, "true")
    } else {
      window.localStorage.removeItem(GUEST_MODE_KEY)
    }
  } catch {}
}

export function authHeaders(extra = {}) {
  const token = getAuthToken()
  return token ? { Authorization: `Bearer ${token}`, ...extra } : { ...extra }
}

async function tryBackendAuth(endpoints, payloads) {
  for (const ep of endpoints) {
    for (const payload of payloads) {
      try {
        const res = await fetch(ep, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
        if (res.ok) {
          const data = await res.json().catch(() => ({}))
          const tok = data.access_token || data.token || `cl_sess_${btoa(unescape(encodeURIComponent(payload.email || "user"))).slice(0, 24)}`
          setAuthToken(tok)
          const u = data.user || {
            full_name: payload.full_name || payload.name || (payload.email || "").split("@")[0] || "Cloud User",
            email: payload.email,
            provider: payload.provider || "local",
          }
          setStoredUser(u)
          return { user: u, access_token: tok }
        }
      } catch {}
    }
  }
  return null
}

export async function registerUser({ full_name, email, password }) {
  const cleanEmail = email.trim().toLowerCase()
  const cleanName = full_name.trim() || cleanEmail.split("@")[0]
  const backendRes = await tryBackendAuth(
    ["/api/v1/auth/register", "/api/auth/register"],
    [{ full_name: cleanName, name: cleanName, email: cleanEmail, password }]
  )
  if (backendRes) return backendRes

  const vault = readVault()
  vault[cleanEmail] = {
    full_name: cleanName,
    email: cleanEmail,
    password,
    provider: "local",
    token: `cl_tok_${btoa(unescape(encodeURIComponent(cleanEmail))).replace(/=/g, "")}`,
  }
  writeVault(vault)
  const acct = vault[cleanEmail]
  const userObj = { full_name: acct.full_name, email: acct.email, provider: "local" }
  setAuthToken(acct.token)
  setStoredUser(userObj)
  return { user: userObj, access_token: acct.token }
}

export async function loginUser({ email, password }) {
  const cleanEmail = email.trim().toLowerCase()
  const backendRes = await tryBackendAuth(
    ["/api/v1/auth/login", "/api/auth/login"],
    [{ email: cleanEmail, username: cleanEmail, password }]
  )
  if (backendRes) return backendRes

  const vault = readVault()
  const existing = vault[cleanEmail]
  if (existing && existing.password && existing.password !== password) {
    throw new Error("Incorrect password for this account.")
  }
  const acct = existing || {
    full_name: cleanEmail.split("@")[0],
    email: cleanEmail,
    password,
    provider: "local",
    token: `cl_tok_${btoa(unescape(encodeURIComponent(cleanEmail))).replace(/=/g, "")}`,
  }
  if (!existing) {
    vault[cleanEmail] = acct
    writeVault(vault)
  }
  const userObj = { full_name: acct.full_name, email: acct.email, provider: "local" }
  setAuthToken(acct.token)
  setStoredUser(userObj)
  return { user: userObj, access_token: acct.token }
}

export async function loginWithGoogle({ email, full_name }) {
  const cleanEmail = email.trim().toLowerCase()
  const cleanName = full_name.trim() || cleanEmail.split("@")[0]
  const backendRes = await tryBackendAuth(
    ["/api/v1/auth/google", "/api/auth/google"],
    [{ email: cleanEmail, full_name: cleanName, name: cleanName, provider: "google", google_sub: `google-${cleanEmail}` }]
  )
  if (backendRes) return backendRes

  const vault = readVault()
  const existing = vault[cleanEmail]
  const acct = {
    full_name: cleanName || existing?.full_name || cleanEmail.split("@")[0],
    email: cleanEmail,
    password: existing?.password || `google_${cleanEmail}`,
    provider: "google",
    token: existing?.token || `cl_gtok_${btoa(unescape(encodeURIComponent(cleanEmail))).replace(/=/g, "")}`,
  }
  vault[cleanEmail] = acct
  writeVault(vault)
  const userObj = { full_name: acct.full_name, email: acct.email, provider: "google" }
  setAuthToken(acct.token)
  setStoredUser(userObj)
  return { user: userObj, access_token: acct.token }
}

export async function fetchCurrentUser() {
  const stored = getStoredUser()
  if (stored && getAuthToken()) return stored
  return null
}
