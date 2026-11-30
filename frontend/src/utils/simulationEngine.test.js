import test from 'node:test'
import assert from 'node:assert/strict'
import {
  compareWhatIfScenariosLocal,
  runLocalArchitectureSimulation,
} from './simulationEngine.js'

const sampleNodes = [
  { id: 'n-inet', data: { label: 'Internet Gateway', category: 'NETWORKING' } },
  { id: 'n-lb', data: { label: 'Load Balancer', category: 'NETWORKING' } },
  { id: 'n-app', data: { label: 'App Server', category: 'COMPUTE' } },
  { id: 'n-db', data: { label: 'PostgreSQL DB', category: 'DATABASE' } },
]

const sampleEdges = [
  { id: 'e1', source: 'n-inet', target: 'n-lb' },
  { id: 'e2', source: 'n-lb', target: 'n-app' },
  { id: 'e3', source: 'n-app', target: 'n-db' },
]

test('reports FAILED on empty architecture', () => {
  const result = runLocalArchitectureSimulation({ nodes: [], edges: [] })
  assert.equal(result.overall_health, 'FAILED')
  assert.equal(result.analytics.total_resources, 0)
})

test('verifies healthy connected 4-tier architecture and end-to-end traffic path', () => {
  const result = runLocalArchitectureSimulation({
    nodes: sampleNodes,
    edges: sampleEdges,
    sourceNodeId: 'n-inet',
    targetNodeId: 'n-db',
  })
  assert.equal(result.overall_health, 'HEALTHY')
  assert.equal(result.analytics.connected_resources, 4)
  assert.equal(result.analytics.successful_connections, 3)
  assert.equal(result.traffic_trace.status, 'SUCCESS')
  assert.equal(result.traffic_trace.hops.length, 3)
})

test('detects degraded architecture and blocked traffic on database failure and restores on recovery', () => {
  const failed = runLocalArchitectureSimulation({
    nodes: sampleNodes,
    edges: sampleEdges,
    stateOverrides: { 'n-db': 'FAILED' },
    sourceNodeId: 'n-inet',
    targetNodeId: 'n-db',
  })
  assert.equal(failed.overall_health, 'DEGRADED')
  assert.equal(failed.traffic_trace.status, 'FAILED')
  assert.match(failed.traffic_trace.reason, /PostgreSQL DB/i)

  const recovered = runLocalArchitectureSimulation({
    nodes: sampleNodes,
    edges: sampleEdges,
    stateOverrides: {},
    sourceNodeId: 'n-inet',
    targetNodeId: 'n-db',
  })
  assert.equal(recovered.overall_health, 'HEALTHY')
  assert.equal(recovered.traffic_trace.status, 'SUCCESS')
})

test('detects disconnected link and isolates what-if scenarios without mutating input nodes', () => {
  const snapshotBefore = JSON.stringify(sampleNodes)
  const comparison = compareWhatIfScenariosLocal({
    nodes: sampleNodes,
    edges: sampleEdges,
    scenarioName: 'App-to-DB Link Cut',
    disabledEdgeIds: ['e3'],
    sourceNodeId: 'n-inet',
    targetNodeId: 'n-db',
  })

  assert.equal(comparison.baseline.overall_health, 'HEALTHY')
  assert.equal(comparison.scenario.overall_health, 'DEGRADED')
  assert.equal(comparison.delta.newly_unavailable_resources.length, 1)
  assert.equal(comparison.delta.newly_unavailable_resources[0].node_id, 'n-db')
  assert.equal(JSON.stringify(sampleNodes), snapshotBefore)
})
