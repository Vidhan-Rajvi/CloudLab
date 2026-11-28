import {
  ARCHITECTURE_FORMAT,
  ARCHITECTURE_VERSION,
} from './architectureExport.js'

import { COMPONENT_CATALOG } from '../data/componentCatalog.js'
import { getConfigFields } from './componentSchemas.js'
import { validateConnection } from './connectionRules.js'

const componentMap = new Map(
  COMPONENT_CATALOG.map((component) => [component.id, component]),
)

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  )
}

function addIssue(issues, severity, code, message, itemId = null) {
  issues.push({ severity, code, message, itemId })
}

function validateConfig(node, errors, warnings) {
  const config = node.data.config
  const fields = getConfigFields(node.data.category)

  if (!isPlainObject(config)) {
    addIssue(
      errors,
      'error',
      'invalid-config',
      `Resource "${node.id}" must contain a configuration object.`,
      node.id,
    )
    return
  }

  for (const field of fields) {
    const value = config[field.key]
    const missing =
      value === undefined ||
      value === null ||
      String(value).trim() === ''

    if (missing) {
      if (field.required) {
        addIssue(
          warnings,
          'warning',
          'missing-config',
          `Resource "${node.id}" is missing "${field.label}".`,
          node.id,
        )
      }
      continue
    }

    if (field.type === 'number') {
      const numberValue = Number(value)

      if (!Number.isFinite(numberValue)) {
        addIssue(
          errors,
          'error',
          'invalid-config-number',
          `"${field.label}" on resource "${node.id}" must be a number.`,
          node.id,
        )
        continue
      }

      if (
        (field.min !== undefined && numberValue < field.min) ||
        (field.max !== undefined && numberValue > field.max)
      ) {
        addIssue(
          errors,
          'error',
          'config-number-range',
          `"${field.label}" on resource "${node.id}" must be between ${field.min} and ${field.max}.`,
          node.id,
        )
      }
    }

    if (
      field.type === 'select' &&
      field.options &&
      !field.options.includes(value)
    ) {
      addIssue(
        errors,
        'error',
        'invalid-config-option',
        `"${value}" is not a supported option for "${field.label}" on resource "${node.id}".`,
        node.id,
      )
    }
  }
}

export function validateArchitectureDocument(document) {
  const errors = []
  const warnings = []

  if (!isPlainObject(document)) {
    return {
      valid: false,
      errors: [{
        severity: 'error',
        code: 'invalid-document',
        message: 'The imported file must contain a JSON object.',
        itemId: null,
      }],
      warnings,
      architecture: null,
    }
  }

  if (document.format !== ARCHITECTURE_FORMAT) {
    addIssue(
      errors,
      'error',
      'unsupported-format',
      'This file is not a supported CloudLab architecture export.',
    )
  }

  if (document.version !== ARCHITECTURE_VERSION) {
    addIssue(
      errors,
      'error',
      'unsupported-version',
      `Unsupported architecture version. Expected version ${ARCHITECTURE_VERSION}.`,
    )
  }

  const design = document.design

  if (!isPlainObject(design)) {
    addIssue(
      errors,
      'error',
      'invalid-design',
      'The architecture must contain a design object.',
    )

    return {
      valid: false,
      errors,
      warnings,
      architecture: null,
    }
  }

  if (typeof design.name !== 'string' || !design.name.trim()) {
    addIssue(
      errors,
      'error',
      'invalid-name',
      'The architecture must have a non-empty design name.',
    )
  }

  if (
    design.description !== undefined &&
    typeof design.description !== 'string'
  ) {
    addIssue(
      errors,
      'error',
      'invalid-description',
      'The architecture description must be text.',
    )
  }

  if (!Array.isArray(design.nodes)) {
    addIssue(
      errors,
      'error',
      'invalid-nodes',
      'The architecture nodes property must be an array.',
    )
  }

  if (!Array.isArray(design.edges)) {
    addIssue(
      errors,
      'error',
      'invalid-edges',
      'The architecture edges property must be an array.',
    )
  }

  if (!Array.isArray(design.nodes) || !Array.isArray(design.edges)) {
    return {
      valid: false,
      errors,
      warnings,
      architecture: null,
    }
  }

  if (design.nodes.length > 500) {
    addIssue(
      errors,
      'error',
      'too-many-nodes',
      'An architecture cannot contain more than 500 resources.',
    )
  }

  if (design.edges.length > 1000) {
    addIssue(
      errors,
      'error',
      'too-many-edges',
      'An architecture cannot contain more than 1000 connections.',
    )
  }

  const nodeIds = new Set()
  const restoredNodes = []

  for (const node of design.nodes) {
    if (!isPlainObject(node)) {
      addIssue(errors, 'error', 'invalid-node', 'A resource entry is not an object.')
      continue
    }

    if (typeof node.id !== 'string' || !node.id.trim()) {
      addIssue(errors, 'error', 'invalid-node-id', 'A resource has an invalid ID.')
      continue
    }

    if (nodeIds.has(node.id)) {
      addIssue(
        errors,
        'error',
        'duplicate-node-id',
        `Duplicate resource ID "${node.id}".`,
        node.id,
      )
      continue
    }

    nodeIds.add(node.id)

    if (
      !isPlainObject(node.position) ||
      !Number.isFinite(node.position.x) ||
      !Number.isFinite(node.position.y)
    ) {
      addIssue(
        errors,
        'error',
        'invalid-position',
        `Resource "${node.id}" has an invalid canvas position.`,
        node.id,
      )
      continue
    }

    if (!isPlainObject(node.data)) {
      addIssue(
        errors,
        'error',
        'invalid-node-data',
        `Resource "${node.id}" must contain a data object.`,
        node.id,
      )
      continue
    }

    const component = componentMap.get(node.data.componentId)

    if (!component) {
      addIssue(
        errors,
        'error',
        'unknown-component',
        `Resource "${node.id}" uses an unknown component ID.`,
        node.id,
      )
      continue
    }

    const expectedCategory = component.category.toUpperCase()
    const suppliedCategory = String(node.data.category || '').toUpperCase()

    if (suppliedCategory !== expectedCategory) {
      addIssue(
        errors,
        'error',
        'component-category-mismatch',
        `Resource "${node.id}" has a category that does not match "${component.label}".`,
        node.id,
      )
      continue
    }

    if (
      typeof node.data.label !== 'string' ||
      !node.data.label.trim()
    ) {
      addIssue(
        errors,
        'error',
        'invalid-node-label',
        `Resource "${node.id}" must have a label.`,
        node.id,
      )
      continue
    }

    const normalizedNode = {
      id: node.id,
      type: 'infrastructure',
      position: {
        x: node.position.x,
        y: node.position.y,
      },
      data: {
        ...node.data,
        category: expectedCategory,
        configured: node.data.configured === true,
        config: isPlainObject(node.data.config)
          ? { ...node.data.config }
          : node.data.config,
      },
      selected: false,
    }

    delete normalizedNode.data.validationStatus

    validateConfig(normalizedNode, errors, warnings)
    restoredNodes.push(normalizedNode)
  }

  const edgeIds = new Set()
  const connections = new Set()
  const nodeMap = new Map(restoredNodes.map((node) => [node.id, node]))
  const restoredEdges = []

  for (const edge of design.edges) {
    if (!isPlainObject(edge)) {
      addIssue(errors, 'error', 'invalid-edge', 'A connection entry is not an object.')
      continue
    }

    if (typeof edge.id !== 'string' || !edge.id.trim()) {
      addIssue(errors, 'error', 'invalid-edge-id', 'A connection has an invalid ID.')
      continue
    }

    if (edgeIds.has(edge.id)) {
      addIssue(
        errors,
        'error',
        'duplicate-edge-id',
        `Duplicate connection ID "${edge.id}".`,
        edge.id,
      )
      continue
    }

    edgeIds.add(edge.id)

    if (
      typeof edge.source !== 'string' ||
      typeof edge.target !== 'string'
    ) {
      addIssue(
        errors,
        'error',
        'invalid-edge-endpoints',
        `Connection "${edge.id}" has invalid endpoints.`,
        edge.id,
      )
      continue
    }

    const sourceNode = nodeMap.get(edge.source)
    const targetNode = nodeMap.get(edge.target)

    if (!sourceNode || !targetNode) {
      addIssue(
        errors,
        'error',
        'missing-endpoint',
        `Connection "${edge.id}" references a resource that does not exist.`,
        edge.id,
      )
      continue
    }

    const connectionKey = `${edge.source}::${edge.target}`

    if (connections.has(connectionKey)) {
      addIssue(
        errors,
        'error',
        'duplicate-connection',
        `Duplicate connection from "${edge.source}" to "${edge.target}".`,
        edge.id,
      )
      continue
    }

    connections.add(connectionKey)

    const connectionValidation = validateConnection(sourceNode, targetNode)

    if (!connectionValidation.valid) {
      addIssue(
        errors,
        'error',
        'unsupported-connection',
        `Connection "${edge.id}": ${connectionValidation.reason}`,
        edge.id,
      )
      continue
    }

    restoredEdges.push({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle:
        typeof edge.sourceHandle === 'string' ? edge.sourceHandle : null,
      targetHandle:
        typeof edge.targetHandle === 'string' ? edge.targetHandle : null,
      label:
        typeof edge.label === 'string' && edge.label
          ? edge.label
          : connectionValidation.label,
      type: typeof edge.type === 'string' ? edge.type : 'smoothstep',
      animated: edge.animated !== false,
      ...(isPlainObject(edge.markerEnd) ? { markerEnd: edge.markerEnd } : {}),
      ...(isPlainObject(edge.style) ? { style: edge.style } : {}),
      selected: false,
    })
  }

  if (design.nodes.length === 0) {
    addIssue(
      warnings,
      'warning',
      'empty-architecture',
      'This architecture does not contain any resources.',
    )
  }

  const valid = errors.length === 0

  return {
    valid,
    errors,
    warnings,
    architecture: valid
      ? {
          name: design.name.trim(),
          description: design.description || '',
          nodes: restoredNodes,
          edges: restoredEdges,
        }
      : null,
  }
}

export function parseArchitectureJSON(jsonText) {
  let document

  try {
    document = JSON.parse(jsonText)
  } catch {
    return {
      valid: false,
      errors: [{
        severity: 'error',
        code: 'invalid-json',
        message: 'The selected file is not valid JSON.',
        itemId: null,
      }],
      warnings: [],
      architecture: null,
    }
  }

  return validateArchitectureDocument(document)
}
