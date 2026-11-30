export const HEALTHY_STATES = new Set(['RUNNING', 'AVAILABLE'])

function cloneData(value) {
  return JSON.parse(JSON.stringify(value))
}

function defaultStateForNode(node) {
  const category = String(node?.data?.category || '').toUpperCase()
  return category === 'STORAGE' ? 'AVAILABLE' : 'RUNNING'
}

function findShortestPath(adjacency, sourceId, targetId) {
  if (sourceId === targetId) return [{ nodeId: sourceId, edgeId: null }]
  const visited = new Set([sourceId])
  const queue = [[{ nodeId: sourceId, edgeId: null }]]

  while (queue.length > 0) {
    const path = queue.shift()
    const current = path[path.length - 1].nodeId
    for (const neighbor of adjacency[current] || []) {
      if (visited.has(neighbor.nodeId)) continue
      const nextPath = [...path, neighbor]
      if (neighbor.nodeId === targetId) return nextPath
      visited.add(neighbor.nodeId)
      queue.push(nextPath)
    }
  }
  return null
}

export function runLocalArchitectureSimulation({
  nodes = [],
  edges = [],
  stateOverrides = {},
  disabledEdgeIds = [],
  sourceNodeId = null,
  targetNodeId = null,
}) {
  const startTime = performance.now()
  const copiedNodes = cloneData(nodes)
  const copiedEdges = cloneData(edges)
  const disabledSet = new Set(disabledEdgeIds)

  const nodeMap = new Map()
  const resourceStates = {}

  for (const node of copiedNodes) {
    const nid = String(node.id)
    nodeMap.set(nid, node)
    const baseState = defaultStateForNode(node)
    const state = stateOverrides[nid] || baseState
    resourceStates[nid] = {
      node_id: nid,
      label: node.data?.label || nid,
      category: String(node.data?.category || 'COMPUTE').toUpperCase(),
      state,
      healthy: HEALTHY_STATES.has(state),
      overridden: Boolean(stateOverrides[nid]),
    }
  }

  const activeAdj = {}
  const anyAdj = {}
  for (const nid of nodeMap.keys()) {
    activeAdj[nid] = []
    anyAdj[nid] = []
  }

  const edgeResults = []
  for (const edge of copiedEdges) {
    const eid = String(edge.id)
    const src = String(edge.source)
    const tgt = String(edge.target)
    const srcInfo = resourceStates[src]
    const tgtInfo = resourceStates[tgt]

    if (!srcInfo || !tgtInfo) {
      edgeResults.append?.()
      edgeResults.push({
        edge_id: eid,
        source: src,
        target: tgt,
        source_label: srcInfo?.label || src,
        target_label: tgtInfo?.label || tgt,
        status: 'INVALID_ENDPOINT',
        reason: 'Missing source or target endpoint.',
      })
      continue
    }

    anyAdj[src].push({ nodeId: tgt, edgeId: eid })
    anyAdj[tgt].push({ nodeId: src, edgeId: eid })

    if (disabledSet.has(eid)) {
      edgeResults.push({
        edge_id: eid,
        source: src,
        target: tgt,
        source_label: srcInfo.label,
        target_label: tgtInfo.label,
        status: 'DISCONNECTED',
        reason: 'Connection disconnected in simulation.',
      })
      continue
    }

    if (!srcInfo.healthy || !tgtInfo.healthy) {
      const bad = !srcInfo.healthy ? srcInfo : tgtInfo
      edgeResults.push({
        edge_id: eid,
        source: src,
        target: tgt,
        source_label: srcInfo.label,
        target_label: tgtInfo.label,
        status: 'FAILED',
        reason: `Endpoint '${bad.label}' is ${bad.state}.`,
      })
      continue
    }

    activeAdj[src].push({ nodeId: tgt, edgeId: eid })
    activeAdj[tgt].push({ nodeId: src, edgeId: eid })
    edgeResults.push({
      edge_id: eid,
      source: src,
      target: tgt,
      source_label: srcInfo.label,
      target_label: tgtInfo.label,
      status: 'CONNECTED',
      reason: 'Active communication path verified.',
    })
  }

  const unreachableNodeIds = []
  if (nodeMap.size > 1) {
    const healthyIds = Object.values(resourceStates)
      .filter((r) => r.healthy)
      .map((r) => r.node_id)

    if (healthyIds.length > 0) {
      const rootId =
        healthyIds.find((nid) =>
          ['internet', 'gateway', 'cdn', 'load balancer', 'cloud'].some((kw) =>
            resourceStates[nid].label.toLowerCase().includes(kw),
          ),
        ) || healthyIds[0]

      const reachable = new Set([rootId])
      const queue = [rootId]
      while (queue.length > 0) {
        const curr = queue.shift()
        for (const nxt of activeAdj[curr] || []) {
          if (!reachable.has(nxt.nodeId)) {
            reachable.add(nxt.nodeId)
            queue.push(nxt.nodeId)
          }
        }
      }

      for (const nid of healthyIds) {
        if (!reachable.has(nid)) {
          unreachableNodeIds.push(nid)
          if (!stateOverrides[nid]) {
            resourceStates[nid].state = 'UNREACHABLE'
            resourceStates[nid].healthy = false
          }
        }
      }
    }
  }

  let trafficTrace = null
  if (sourceNodeId || targetNodeId) {
    if (!sourceNodeId || !targetNodeId) {
      trafficTrace = {
        status: 'INVALID',
        source_node_id: sourceNodeId,
        target_node_id: targetNodeId,
        hops: [],
        edge_ids: [],
        node_ids: [],
        reason: 'Select both a source and destination resource.',
      }
    } else if (!nodeMap.has(sourceNodeId) || !nodeMap.has(targetNodeId)) {
      trafficTrace = {
        status: 'INVALID',
        source_node_id: sourceNodeId,
        target_node_id: targetNodeId,
        hops: [],
        edge_ids: [],
        node_ids: [],
        reason: 'Selected source or destination node does not exist.',
      }
    } else {
      const srcInfo = resourceStates[sourceNodeId]
      const tgtInfo = resourceStates[targetNodeId]
      if (!srcInfo.healthy) {
        trafficTrace = {
          status: 'FAILED',
          source_node_id: sourceNodeId,
          target_node_id: targetNodeId,
          hops: [],
          edge_ids: [],
          node_ids: [sourceNodeId],
          reason: `Source resource '${srcInfo.label}' is ${srcInfo.state}.`,
        }
      } else if (!tgtInfo.healthy) {
        trafficTrace = {
          status: 'FAILED',
          source_node_id: sourceNodeId,
          target_node_id: targetNodeId,
          hops: [],
          edge_ids: [],
          node_ids: [sourceNodeId, targetNodeId],
          reason: `Destination resource '${tgtInfo.label}' is ${tgtInfo.state}.`,
        }
      } else {
        const path = findShortestPath(activeAdj, sourceNodeId, targetNodeId)
        if (path) {
          const hops = []
          for (let i = 0; i < path.length - 1; i += 1) {
            hops.push({
              step: i + 1,
              from_id: path[i].nodeId,
              from_label: resourceStates[path[i].nodeId].label,
              to_id: path[i + 1].nodeId,
              to_label: resourceStates[path[i + 1].nodeId].label,
              edge_id: path[i + 1].edgeId,
              status: 'DELIVERED',
            })
          }
          trafficTrace = {
            status: 'SUCCESS',
            source_node_id: sourceNodeId,
            target_node_id: targetNodeId,
            hops,
            edge_ids: path.map((p) => p.edgeId).filter(Boolean),
            node_ids: path.map((p) => p.nodeId),
            reason: `Simulated request delivered across ${hops.length} hop(s).`,
          }
        } else {
          const structural = findShortestPath(anyAdj, sourceNodeId, targetNodeId)
          trafficTrace = {
            status: 'FAILED',
            source_node_id: sourceNodeId,
            target_node_id: targetNodeId,
            hops: [],
            edge_ids: [],
            node_ids: [sourceNodeId, targetNodeId],
            reason: structural
              ? 'Path blocked by an intermediate failed resource or disconnected link.'
              : 'No network connection path exists between source and destination.',
          }
        }
      }
    }
  }

  const allResources = Object.values(resourceStates)
  const totalResources = allResources.length
  const connectedResources = allResources.filter((r) => r.healthy).length
  const failedResources = totalResources - connectedResources
  const successfulConnections = edgeResults.filter((e) => e.status === 'CONNECTED').length
  const failedConnections = edgeResults.length - successfulConnections

  let overallHealth = 'HEALTHY'
  if (totalResources === 0 || connectedResources === 0) {
    overallHealth = 'FAILED'
  } else if (
    failedResources > 0 ||
    failedConnections > 0 ||
    (trafficTrace && trafficTrace.status !== 'SUCCESS')
  ) {
    overallHealth = 'DEGRADED'
  }

  return {
    overall_health: overallHealth,
    summary:
      overallHealth === 'HEALTHY'
        ? `All ${totalResources} resource(s) and ${successfulConnections} connection(s) are healthy and reachable.`
        : overallHealth === 'DEGRADED'
          ? `Architecture degraded: ${failedResources} unavailable/unreachable resource(s) and ${failedConnections} broken link(s).`
          : 'Simulation failed: no healthy operational resources available.',
    resource_states: allResources,
    edge_results: edgeResults,
    unreachable_node_ids: unreachableNodeIds,
    traffic_trace: trafficTrace,
    analytics: {
      total_resources: totalResources,
      connected_resources: connectedResources,
      failed_resources: failedResources,
      total_connections: edgeResults.length,
      successful_connections: successfulConnections,
      failed_connections: failedConnections,
      execution_time_ms: Number((performance.now() - startTime).toFixed(2)),
    },
  }
}

export function compareWhatIfScenariosLocal({
  nodes = [],
  edges = [],
  scenarioName = 'What-If Scenario',
  stateOverrides = {},
  disabledEdgeIds = [],
  sourceNodeId = null,
  targetNodeId = null,
}) {
  const baseline = runLocalArchitectureSimulation({
    nodes,
    edges,
    stateOverrides: {},
    disabledEdgeIds: [],
    sourceNodeId,
    targetNodeId,
  })
  const scenario = runLocalArchitectureSimulation({
    nodes,
    edges,
    stateOverrides,
    disabledEdgeIds,
    sourceNodeId,
    targetNodeId,
  })

  const baselineHealthy = new Set(
    baseline.resource_states.filter((r) => r.healthy).map((r) => r.node_id),
  )
  const newlyUnavailable = scenario.resource_states.filter(
    (r) => baselineHealthy.has(r.node_id) && !r.healthy,
  )

  return {
    scenario_name: scenarioName,
    baseline,
    scenario,
    delta: {
      health_transition: `${baseline.overall_health} -> ${scenario.overall_health}`,
      newly_unavailable_resources: newlyUnavailable,
      connected_resource_delta:
        scenario.analytics.connected_resources - baseline.analytics.connected_resources,
      successful_connection_delta:
        scenario.analytics.successful_connections - baseline.analytics.successful_connections,
    },
  }
}
