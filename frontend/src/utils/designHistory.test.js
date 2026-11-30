import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createHistoryEntry,
  createInitialHistoryState,
  jumpToHistoryIndex,
  pushHistoryEntry,
  redoHistory,
  undoHistory,
} from './designHistory.js'

function makeNode(id, label = 'Web Server', x = 100) {
  return {
    id,
    type: 'infrastructure',
    position: { x, y: 100 },
    selected: true,
    data: {
      label,
      category: 'COMPUTE',
      componentId: 'web-server',
      config: { vcpu: '2' },
      validationStatus: 'valid',
    },
  }
}

test('pushes entries, undoes, and redoes in exact order', () => {
  const s0 = createHistoryEntry({ label: 'Initial canvas', nodes: [], edges: [] })
  let state = createInitialHistoryState(s0)

  const s1 = createHistoryEntry({ label: 'Added Web Server', nodes: [makeNode('n1')], edges: [] })
  const s2 = createHistoryEntry({
    label: 'Added App Server',
    nodes: [makeNode('n1'), makeNode('n2', 'App Server', 300)],
    edges: [],
  })

  state = pushHistoryEntry(state, s1)
  state = pushHistoryEntry(state, s2)
  assert.equal(state.past.length, 2)
  assert.equal(state.present.nodes.length, 2)

  state = undoHistory(state)
  assert.equal(state.present.nodes.length, 1)
  assert.equal(state.future.length, 1)

  state = undoHistory(state)
  assert.equal(state.present.nodes.length, 0)
  assert.equal(state.future.length, 2)

  state = redoHistory(state)
  assert.equal(state.present.nodes.length, 1)
})

test('discards redo future when a new action occurs after undo', () => {
  const s0 = createHistoryEntry({ label: 'Start', nodes: [], edges: [] })
  let state = createInitialHistoryState(s0)

  state = pushHistoryEntry(state, createHistoryEntry({ label: 'Step 1', nodes: [makeNode('n1')] }))
  state = pushHistoryEntry(state, createHistoryEntry({ label: 'Step 2', nodes: [makeNode('n1'), makeNode('n2')] }))

  state = undoHistory(state)
  assert.equal(state.future.length, 1)

  state = pushHistoryEntry(state, createHistoryEntry({ label: 'Branch step', nodes: [makeNode('n3')] }))
  assert.equal(state.future.length, 0)
  assert.equal(state.present.label, 'Branch step')
})

test('ignores duplicate identical snapshots and strips transient fields', () => {
  const s0 = createHistoryEntry({ label: 'Init', nodes: [makeNode('n1')], edges: [] })
  assert.equal(s0.nodes[0].selected, undefined)
  assert.equal(s0.nodes[0].data.validationStatus, undefined)

  let state = createInitialHistoryState(s0)
  const duplicate = createHistoryEntry({ label: 'Noop', nodes: [makeNode('n1')], edges: [] })
  state = pushHistoryEntry(state, duplicate)
  assert.equal(state.past.length, 0)
})

test('enforces maximum bounded history length', () => {
  let state = createInitialHistoryState(
    createHistoryEntry({ label: 'Init', nodes: [], edges: [] }),
  )

  for (let i = 1; i <= 10; i += 1) {
    state = pushHistoryEntry(
      state,
      createHistoryEntry({ label: `Step ${i}`, nodes: [makeNode(`n-${i}`, 'Web', i * 10)] }),
      5,
    )
  }

  assert.equal(state.past.length, 5)
  assert.equal(state.past[0].label, 'Step 5')
  assert.equal(state.present.label, 'Step 10')
})

test('jumps directly to any timeline index safely', () => {
  let state = createInitialHistoryState(createHistoryEntry({ label: 'S0', nodes: [] }))
  state = pushHistoryEntry(state, createHistoryEntry({ label: 'S1', nodes: [makeNode('1')] }))
  state = pushHistoryEntry(state, createHistoryEntry({ label: 'S2', nodes: [makeNode('1'), makeNode('2')] }))

  state = jumpToHistoryIndex(state, 0)
  assert.equal(state.present.label, 'S0')
  assert.equal(state.past.length, 0)
  assert.equal(state.future.length, 2)
})
