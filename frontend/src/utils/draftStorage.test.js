import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildDraftRecord,
  clearLocalDraft,
  isDraftMeaningful,
  loadLocalDraft,
  saveLocalDraft,
} from './draftStorage.js'

test('saves, loads, and clears local architecture drafts cleanly', async () => {
  await clearLocalDraft()
  assert.equal(await loadLocalDraft(), null)

  const saved = await saveLocalDraft({
    sourceDesignId: 42,
    name: 'Recovered AWS Stack',
    description: 'Draft with unsaved edits',
    nodes: [
      {
        id: 'n1',
        type: 'infrastructure',
        position: { x: 120, y: 180 },
        selected: true,
        data: {
          label: 'AWS Cloud',
          category: 'CLOUD',
          componentId: 'aws-cloud',
          validationStatus: 'valid',
        },
      },
    ],
    edges: [],
  })

  assert.equal(saved.sourceDesignId, 42)
  assert.equal(saved.nodes[0].selected, undefined)
  assert.equal(saved.nodes[0].data.validationStatus, undefined)

  const loaded = await loadLocalDraft()
  assert.equal(loaded.name, 'Recovered AWS Stack')
  assert.equal(loaded.nodes.length, 1)
  assert.equal(isDraftMeaningful(loaded), true)

  await clearLocalDraft()
  assert.equal(await loadLocalDraft(), null)
})

test('identifies empty drafts as non-recoverable', () => {
  const empty = buildDraftRecord({ nodes: [], edges: [] })
  assert.equal(isDraftMeaningful(empty), false)
})
