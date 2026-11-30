export const MAX_HISTORY_ENTRIES = 50

function cloneValue(value) {
  if (typeof structuredClone === 'function') {
    return structuredClone(value)
  }
  return JSON.parse(JSON.stringify(value))
}

export function sanitizeSnapshotNodes(nodes = []) {
  return nodes.map((node) => {
    const data = cloneValue(node.data || {})
    delete data.validationStatus
    return {
      id: node.id,
      type: node.type || 'infrastructure',
      position: {
        x: Math.round((node.position?.x || 0) * 100) / 100,
        y: Math.round((node.position?.y || 0) * 100) / 100,
      },
      data,
    }
  })
}

export function sanitizeSnapshotEdges(edges = []) {
  return edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.sourceHandle || null,
    targetHandle: edge.targetHandle || null,
    label: edge.label || '',
    type: edge.type || 'smoothstep',
    animated: edge.animated ?? true,
    ...(edge.markerEnd ? { markerEnd: cloneValue(edge.markerEnd) } : {}),
    ...(edge.style ? { style: cloneValue(edge.style) } : {}),
  }))
}

export function createHistoryEntry({
  label = 'Canvas updated',
  name = 'Untitled Architecture',
  description = '',
  nodes = [],
  edges = [],
  timestamp = new Date().toISOString(),
}) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    label,
    timestamp,
    name: String(name || 'Untitled Architecture'),
    description: String(description || ''),
    nodes: sanitizeSnapshotNodes(nodes),
    edges: sanitizeSnapshotEdges(edges),
  }
}

export function areSnapshotsEqual(a, b) {
  if (!a || !b) return false
  return (
    a.name === b.name &&
    a.description === b.description &&
    JSON.stringify(a.nodes) === JSON.stringify(b.nodes) &&
    JSON.stringify(a.edges) === JSON.stringify(b.edges)
  )
}

export function createInitialHistoryState(initialEntry) {
  return {
    past: [],
    present: initialEntry,
    future: [],
  }
}

export function pushHistoryEntry(historyState, nextEntry, maxEntries = MAX_HISTORY_ENTRIES) {
  if (!historyState?.present) {
    return createInitialHistoryState(nextEntry)
  }

  if (areSnapshotsEqual(historyState.present, nextEntry)) {
    return historyState
  }

  const nextPast = [...historyState.past, historyState.present]
  const trimmedPast =
    nextPast.length > maxEntries
      ? nextPast.slice(nextPast.length - maxEntries)
      : nextPast

  return {
    past: trimmedPast,
    present: nextEntry,
    future: [],
  }
}

export function undoHistory(historyState) {
  if (!historyState || historyState.past.length === 0) {
    return historyState
  }

  const previous = historyState.past[historyState.past.length - 1]
  const nextPast = historyState.past.slice(0, -1)

  return {
    past: nextPast,
    present: previous,
    future: [historyState.present, ...historyState.future],
  }
}

export function redoHistory(historyState) {
  if (!historyState || historyState.future.length === 0) {
    return historyState
  }

  const [next, ...remainingFuture] = historyState.future

  return {
    past: [...historyState.past, historyState.present],
    present: next,
    future: remainingFuture,
  }
}

export function jumpToHistoryIndex(historyState, timelineIndex) {
  if (!historyState) return historyState
  const timeline = [
    ...historyState.past,
    historyState.present,
    ...historyState.future,
  ]

  if (timelineIndex < 0 || timelineIndex >= timeline.length) {
    return historyState
  }

  return {
    past: timeline.slice(0, timelineIndex),
    present: timeline[timelineIndex],
    future: timeline.slice(timelineIndex + 1),
  }
}
