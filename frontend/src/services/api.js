const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

const apiRequest = async (path, options = {}) => {
  const { method = 'GET', body, headers = {} } = options

  const requestHeaders = {
    Accept: 'application/json',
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
