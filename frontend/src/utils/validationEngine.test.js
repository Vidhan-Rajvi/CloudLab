import assert from 'node:assert/strict'
import { validateInfrastructure } from './validationEngine.js'
import { getDefaultConfig } from './componentSchemas.js'

// Test 1: Empty canvas -> Error
const emptyRes = validateInfrastructure([], [])
assert.equal(emptyRes.isValid, false)
assert.equal(emptyRes.summary.errors, 1)
assert.equal(emptyRes.issues[0].id, 'canvas-empty')
console.log('1. Empty canvas check passed:', emptyRes.issues[0].title)

// Test 2: Valid 3-tier architecture -> Valid (0 errors, 0 warnings)
const validNodes = [
  {
    id: 'c1',
    position: { x: 80, y: 120 },
    data: {
      label: 'AWS Cloud',
      category: 'CLOUD',
      configured: true,
      config: getDefaultConfig('aws-cloud', 'CLOUD'),
    },
  },
  {
    id: 'v1',
    position: { x: 400, y: 120 },
    data: {
      label: 'App VM',
      category: 'COMPUTE',
      configured: true,
      config: getDefaultConfig('virtual-machine', 'COMPUTE'),
    },
  },
  {
    id: 'd1',
    position: { x: 720, y: 120 },
    data: {
      label: 'Primary DB',
      category: 'DATABASE',
      configured: true,
      config: getDefaultConfig('postgresql', 'DATABASE'),
    },
  },
]
const validEdges = [
  { id: 'e1', source: 'c1', target: 'v1' },
  { id: 'e2', source: 'v1', target: 'd1' },
]
const validRes = validateInfrastructure(validNodes, validEdges)
assert.equal(validRes.isValid, true)
assert.equal(validRes.summary.errors, 0)
assert.equal(validRes.summary.warnings, 0)
console.log('2. Valid 3-tier architecture check passed:', validRes.summary)

// Test 3: Invalid config, invalid CIDR, duplicate connection, and isolated node
const brokenNodes = [
  {
    id: 'v1',
    position: { x: 0, y: 0 },
    data: {
      label: 'Bad VM',
      category: 'COMPUTE',
      configured: false,
      config: { region: 'us-east-1', vcpu: '0', memoryGb: '4', os: '' },
    },
  },
  {
    id: 'n1',
    position: { x: 200, y: 0 },
    data: {
      label: 'Bad VPC',
      category: 'NETWORKING',
      configured: true,
      config: { region: 'us-east-1', cidrBlock: '999.0.0.1/99', visibility: 'Private' },
    },
  },
  {
    id: 's1',
    position: { x: 400, y: 0 },
    data: {
      label: 'Isolated Bucket',
      category: 'STORAGE',
      configured: true,
      config: getDefaultConfig('object-storage', 'STORAGE'),
    },
  },
]
const brokenEdges = [
  { id: 'e1', source: 'v1', target: 'n1' },
  { id: 'e2', source: 'v1', target: 'n1' },
]
const brokenRes = validateInfrastructure(brokenNodes, brokenEdges)
assert.equal(brokenRes.isValid, false)
assert.ok(brokenRes.summary.errors >= 4, `Expected >= 4 errors, got ${brokenRes.summary.errors}`)
assert.ok(brokenRes.summary.warnings >= 2, `Expected >= 2 warnings, got ${brokenRes.summary.warnings}`)
console.log('3. Invalid config, duplicate edge & isolated node check passed:', brokenRes.summary)

// Test 4: Unsupported connection relationship & broken edge target
const badRelNodes = [
  {
    id: 'd1',
    position: { x: 0, y: 0 },
    data: {
      label: 'PostgreSQL',
      category: 'DATABASE',
      configured: true,
      config: getDefaultConfig('postgresql', 'DATABASE'),
    },
  },
  {
    id: 'c1',
    position: { x: 200, y: 0 },
    data: {
      label: 'AWS Cloud',
      category: 'CLOUD',
      configured: true,
      config: getDefaultConfig('aws-cloud', 'CLOUD'),
    },
  },
]
const badRelEdges = [
  { id: 'e1', source: 'd1', target: 'c1' },
  { id: 'e2', source: 'd1', target: 'missing-node' },
]
const badRelRes = validateInfrastructure(badRelNodes, badRelEdges)
assert.equal(badRelRes.isValid, false)
assert.equal(badRelRes.summary.errors, 2)
console.log('4. Unsupported connection & missing endpoint check passed:', badRelRes.summary)

console.log('\nALL VALIDATION ENGINE TESTS PASSED!')
