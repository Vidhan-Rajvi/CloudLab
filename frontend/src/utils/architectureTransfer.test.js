import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createArchitectureDocument,
  ARCHITECTURE_FORMAT,
  ARCHITECTURE_VERSION,
} from './architectureExport.js'

import {
  parseArchitectureJSON,
  validateArchitectureDocument,
} from './architectureImport.js'

import { getDefaultConfig } from './componentSchemas.js'

function createValidArchitecture() {
  const nodes = [
    {
      id: 'cloud-1',
      type: 'infrastructure',
      position: { x: 80, y: 120 },
      data: {
        label: 'AWS Cloud',
        category: 'CLOUD',
        componentId: 'aws-cloud',
        description: 'Amazon Web Services environment',
        icon: '☁',
        color: 'orange',
        configured: true,
        config: getDefaultConfig('aws-cloud', 'CLOUD'),
      },
    },
    {
      id: 'compute-1',
      type: 'infrastructure',
      position: { x: 400, y: 120 },
      data: {
        label: 'Virtual Machine',
        category: 'COMPUTE',
        componentId: 'virtual-machine',
        description: 'Virtual compute instance',
        icon: '▣',
        color: 'blue',
        configured: true,
        config: getDefaultConfig('virtual-machine', 'COMPUTE'),
      },
    },
    {
      id: 'database-1',
      type: 'infrastructure',
      position: { x: 720, y: 120 },
      data: {
        label: 'PostgreSQL',
        category: 'DATABASE',
        componentId: 'postgresql',
        description: 'Relational database',
        icon: '▤',
        color: 'blue',
        configured: true,
        config: getDefaultConfig('postgresql', 'DATABASE'),
      },
    },
  ]

  const edges = [
    {
      id: 'edge-1',
      source: 'cloud-1',
      target: 'compute-1',
      label: 'hosts',
      type: 'smoothstep',
      animated: true,
    },
    {
      id: 'edge-2',
      source: 'compute-1',
      target: 'database-1',
      label: 'queries',
      type: 'smoothstep',
      animated: true,
    },
  ]

  return { nodes, edges }
}

test('exports and imports a valid architecture', () => {
  const { nodes, edges } = createValidArchitecture()

  const document = createArchitectureDocument({
    name: 'Three Tier Architecture',
    description: 'Transfer test',
    nodes,
    edges,
  })

  const result = parseArchitectureJSON(JSON.stringify(document))

  assert.equal(document.format, ARCHITECTURE_FORMAT)
  assert.equal(document.version, ARCHITECTURE_VERSION)
  assert.equal(result.valid, true)
  assert.equal(result.errors.length, 0)
  assert.equal(result.architecture.name, 'Three Tier Architecture')
  assert.equal(result.architecture.nodes.length, 3)
  assert.equal(result.architecture.edges.length, 2)
})

test('removes temporary validation status and selection state on export', () => {
  const { nodes, edges } = createValidArchitecture()

  nodes[0].selected = true
  nodes[0].data.validationStatus = 'error'

  const document = createArchitectureDocument({
    nodes,
    edges,
  })

  assert.equal(document.design.nodes[0].selected, undefined)
  assert.equal(document.design.nodes[0].data.validationStatus, undefined)
})

test('rejects invalid JSON text', () => {
  const result = parseArchitectureJSON('{ invalid json }')

  assert.equal(result.valid, false)
  assert.equal(result.errors[0].code, 'invalid-json')
  assert.equal(result.architecture, null)
})

test('rejects an unsupported architecture version', () => {
  const { nodes, edges } = createValidArchitecture()

  const document = createArchitectureDocument({ nodes, edges })
  document.version = 999

  const result = validateArchitectureDocument(document)

  assert.equal(result.valid, false)
  assert.ok(result.errors.some((issue) => issue.code === 'unsupported-version'))
})

test('rejects unknown component IDs', () => {
  const { nodes, edges } = createValidArchitecture()
  nodes[0].data.componentId = 'unknown-service'

  const document = createArchitectureDocument({ nodes, edges })
  const result = validateArchitectureDocument(document)

  assert.equal(result.valid, false)
  assert.ok(result.errors.some((issue) => issue.code === 'unknown-component'))
})

test('rejects duplicate node IDs', () => {
  const { nodes, edges } = createValidArchitecture()
  nodes[1].id = nodes[0].id

  const document = createArchitectureDocument({ nodes, edges })
  const result = validateArchitectureDocument(document)

  assert.equal(result.valid, false)
  assert.ok(result.errors.some((issue) => issue.code === 'duplicate-node-id'))
})

test('rejects missing edge endpoints', () => {
  const { nodes, edges } = createValidArchitecture()
  edges[0].target = 'missing-resource'

  const document = createArchitectureDocument({ nodes, edges })
  const result = validateArchitectureDocument(document)

  assert.equal(result.valid, false)
  assert.ok(result.errors.some((issue) => issue.code === 'missing-endpoint'))
})

test('rejects unsupported connection relationships', () => {
  const { nodes, edges } = createValidArchitecture()
  edges[0].source = 'database-1'
  edges[0].target = 'cloud-1'

  const document = createArchitectureDocument({ nodes, edges })
  const result = validateArchitectureDocument(document)

  assert.equal(result.valid, false)
  assert.ok(result.errors.some((issue) => issue.code === 'unsupported-connection'))
})

test('rejects duplicate connections', () => {
  const { nodes, edges } = createValidArchitecture()
  edges.push({ ...edges[0], id: 'edge-duplicate' })

  const document = createArchitectureDocument({ nodes, edges })
  const result = validateArchitectureDocument(document)

  assert.equal(result.valid, false)
  assert.ok(result.errors.some((issue) => issue.code === 'duplicate-connection'))
})

test('rejects out-of-range numeric configuration', () => {
  const { nodes, edges } = createValidArchitecture()
  nodes[1].data.config.vcpu = '1000'

  const document = createArchitectureDocument({ nodes, edges })
  const result = validateArchitectureDocument(document)

  assert.equal(result.valid, false)
  assert.ok(result.errors.some((issue) => issue.code === 'config-number-range'))
})

test('allows incomplete required configuration as a warning', () => {
  const { nodes, edges } = createValidArchitecture()
  nodes[1].data.config.os = ''

  const document = createArchitectureDocument({ nodes, edges })
  const result = validateArchitectureDocument(document)

  assert.equal(result.valid, true)
  assert.ok(result.warnings.some((issue) => issue.code === 'missing-config'))
})
