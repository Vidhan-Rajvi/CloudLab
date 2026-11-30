import test from 'node:test'
import assert from 'node:assert/strict'

import {
  ARCHITECTURE_TEMPLATES,
  TEMPLATE_CATEGORIES,
} from '../data/architectureTemplates.js'
import { validateArchitectureDocument } from './architectureImport.js'
import { validateInfrastructure } from './validationEngine.js'

test('defines at least six starter architecture templates', () => {
  assert.ok(ARCHITECTURE_TEMPLATES.length >= 6)
  const ids = new Set(ARCHITECTURE_TEMPLATES.map((t) => t.id))
  assert.equal(ids.size, ARCHITECTURE_TEMPLATES.length)
})

for (const template of ARCHITECTURE_TEMPLATES) {
  test(`template "${template.name}" passes import schema and Phase 9.7 validation`, () => {
    assert.ok(TEMPLATE_CATEGORIES.includes(template.category))

    const importResult = validateArchitectureDocument(template.document)
    assert.equal(
      importResult.valid,
      true,
      `Template ${template.id} failed document validation: ${JSON.stringify(importResult.errors)}`,
    )
    assert.equal(importResult.errors.length, 0)

    const engineResult = validateInfrastructure(
      importResult.architecture.nodes,
      importResult.architecture.edges,
    )
    assert.equal(
      engineResult.isValid,
      true,
      `Template ${template.id} failed infrastructure validation: ${JSON.stringify(engineResult.issues)}`,
    )
    assert.equal(engineResult.summary.errors, 0)
  })
}
