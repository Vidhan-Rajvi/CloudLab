import { getConfigFields } from './componentSchemas.js'
import { validateConnection } from './connectionRules.js'

const CIDR_REGEX = /^(25[0-5]|2[0-4]\d|[01]?\d\d?)\.(25[0-5]|2[0-4]\d|[01]?\d\d?)\.(25[0-5]|2[0-4]\d|[01]?\d\d?)\.(25[0-5]|2[0-4]\d|[01]?\d\d?)\/([0-9]|[1-2][0-9]|3[0-2])$/

export function validateInfrastructure(nodes = [], edges = []) {
  const issues = []
  let totalChecks = 0

  const addIssue = ({ id, severity, category, title, message, nodeId = null, nodeLabel = '' }) => {
    issues.push({
      id,
      severity,
      category,
      title,
      message,
      nodeId,
      nodeLabel,
    })
  }

  // 1. Canvas structure checks
  totalChecks += 1
  if (!Array.isArray(nodes) || nodes.length === 0) {
    addIssue({
      id: 'canvas-empty',
      severity: 'error',
      category: 'Structure',
      title: 'Infrastructure canvas is empty',
      message: 'Add at least one cloud or infrastructure component before validating the design.',
    })
  }

  const seenNodeIds = new Set()
  const nodeMap = new Map()
  const degreeMap = new Map()

  nodes.forEach((node, index) => {
    totalChecks += 1
    const rawId = typeof node?.id === 'string' ? node.id.trim() : ''
    const label = node?.data?.label || rawId || `Resource #${index + 1}`

    if (!rawId) {
      addIssue({
        id: `node-missing-id-${index}`,
        severity: 'error',
        category: 'Structure',
        title: 'Resource is missing an identifier',
        message: `${label} does not have a valid node ID.`,
        nodeLabel: label,
      })
      return
    }

    if (seenNodeIds.has(rawId)) {
      addIssue({
        id: `node-duplicate-id-${rawId}-${index}`,
        severity: 'error',
        category: 'Structure',
        title: 'Duplicate component identifier detected',
        message: `Multiple resources share the same ID "${rawId}". Duplicate IDs can corrupt connections and saved state.`,
        nodeId: rawId,
        nodeLabel: label,
      })
    } else {
      seenNodeIds.add(rawId)
      nodeMap.set(rawId, node)
      degreeMap.set(rawId, 0)
    }

    const posX = node?.position?.x
    const posY = node?.position?.y
    if (typeof posX !== 'number' || Number.isNaN(posX) || typeof posY !== 'number' || Number.isNaN(posY)) {
      addIssue({
        id: `node-invalid-pos-${rawId}`,
        severity: 'warning',
        category: 'Structure',
        title: 'Invalid canvas coordinates',
        message: `${label} has invalid x/y position coordinates on the canvas.`,
        nodeId: rawId,
        nodeLabel: label,
      })
    }
  })

  // 2. Node configuration & parameter validation
  nodeMap.forEach((node, nodeId) => {
    const label = (node.data?.label || '').trim()
    const displayLabel = label || nodeId
    const category = (node.data?.category || '').toUpperCase()
    const config = node.data?.config || {}

    totalChecks += 1
    if (!label) {
      addIssue({
        id: `config-missing-label-${nodeId}`,
        severity: 'error',
        category: 'Configuration',
        title: 'Resource name is missing',
        message: `Component (${category || 'UNKNOWN'}) requires a non-empty resource name.`,
        nodeId,
        nodeLabel: displayLabel,
      })
    }

    totalChecks += 1
    if (!config.region || !String(config.region).trim()) {
      addIssue({
        id: `config-missing-region-${nodeId}`,
        severity: 'warning',
        category: 'Configuration',
        title: 'Deployment region is not set',
        message: `${displayLabel} has no region assigned. Specify a target region or global scope.`,
        nodeId,
        nodeLabel: displayLabel,
      })
    }

    if (!node.data?.configured) {
      addIssue({
        id: `config-unreviewed-${nodeId}`,
        severity: 'warning',
        category: 'Configuration',
        title: 'Component uses unreviewed default settings',
        message: `${displayLabel} was added to the canvas without saving its configuration panel.`,
        nodeId,
        nodeLabel: displayLabel,
      })
    }

    const fields = getConfigFields(category)
    fields.forEach((field) => {
      totalChecks += 1
      const rawVal = config[field.key]
      const strVal = rawVal === undefined || rawVal === null ? '' : String(rawVal).trim()

      if (field.required && !strVal) {
        addIssue({
          id: `config-req-${nodeId}-${field.key}`,
          severity: 'error',
          category: 'Configuration',
          title: `Missing required parameter: ${field.label}`,
          message: `${displayLabel} is missing a value for "${field.label}".`,
          nodeId,
          nodeLabel: displayLabel,
        })
        return
      }

      if (field.type === 'number' && strVal !== '') {
        const num = Number(strVal)
        if (Number.isNaN(num)) {
          addIssue({
            id: `config-nan-${nodeId}-${field.key}`,
            severity: 'error',
            category: 'Configuration',
            title: `Invalid numeric value for ${field.label}`,
            message: `${displayLabel} has a non-numeric value ("${strVal}") for ${field.label}.`,
            nodeId,
            nodeLabel: displayLabel,
          })
        } else if (
          (field.min !== undefined && num < field.min) ||
          (field.max !== undefined && num > field.max)
        ) {
          addIssue({
            id: `config-range-${nodeId}-${field.key}`,
            severity: 'error',
            category: 'Configuration',
            title: `${field.label} is out of valid range`,
            message: `${displayLabel} sets ${field.label} to ${num}, which must be between ${field.min ?? '-∞'} and ${field.max ?? '∞'}.`,
            nodeId,
            nodeLabel: displayLabel,
          })
        }
      }
    })

    if (category === 'NETWORKING' && config.cidrBlock && !CIDR_REGEX.test(String(config.cidrBlock).trim())) {
      addIssue({
        id: `network-invalid-cidr-${nodeId}`,
        severity: 'error',
        category: 'Network',
        title: 'Invalid IPv4 CIDR block format',
        message: `${displayLabel} specifies "${config.cidrBlock}". Expected IPv4 CIDR notation such as 10.0.0.0/16.`,
        nodeId,
        nodeLabel: displayLabel,
      })
    }

    if (category === 'SECURITY' && config.policyMode === 'Audit Only') {
      addIssue({
        id: `security-audit-only-${nodeId}`,
        severity: 'warning',
        category: 'Security',
        title: 'Security policy is in Audit Only mode',
        message: `${displayLabel} is not actively enforcing traffic rules. Switch Enforcement Mode to "Enforce" for production workloads.`,
        nodeId,
        nodeLabel: displayLabel,
      })
    }

    if (category === 'DATABASE' && config.multiAz === 'Disabled') {
      addIssue({
        id: `arch-db-single-az-${nodeId}`,
        severity: 'suggestion',
        category: 'Architecture',
        title: 'Single-AZ database deployment',
        message: `${displayLabel} has Multi-AZ disabled. Enable Multi-AZ for automatic failover and higher availability.`,
        nodeId,
        nodeLabel: displayLabel,
      })
    }
  })

  // 3. Edge & connection validation
  const seenEdgePairs = new Set()

  edges.forEach((edge, index) => {
    totalChecks += 1
    const sourceId = edge?.source
    const targetId = edge?.target
    const sourceNode = nodeMap.get(sourceId)
    const targetNode = nodeMap.get(targetId)

    if (!sourceNode || !targetNode) {
      addIssue({
        id: `edge-broken-${edge?.id || index}`,
        severity: 'error',
        category: 'Connections',
        title: 'Connection references a missing resource',
        message: `Edge "${edge?.id || index + 1}" points to a source or target node that no longer exists on the canvas.`,
        nodeId: sourceNode ? sourceId : targetNode ? targetId : null,
        nodeLabel: sourceNode?.data?.label || targetNode?.data?.label || 'Broken Edge',
      })
      return
    }

    degreeMap.set(sourceId, (degreeMap.get(sourceId) || 0) + 1)
    degreeMap.set(targetId, (degreeMap.get(targetId) || 0) + 1)

    if (sourceId === targetId) {
      addIssue({
        id: `edge-self-${edge?.id || index}`,
        severity: 'error',
        category: 'Connections',
        title: 'Self-referencing connection detected',
        message: `${sourceNode.data?.label || sourceId} cannot connect directly to itself.`,
        nodeId: sourceId,
        nodeLabel: sourceNode.data?.label || sourceId,
      })
      return
    }

    const pairKey = `${sourceId}->${targetId}`
    if (seenEdgePairs.has(pairKey)) {
      addIssue({
        id: `edge-duplicate-${pairKey}-${index}`,
        severity: 'error',
        category: 'Connections',
        title: 'Duplicate connection between resources',
        message: `Multiple connections exist from ${sourceNode.data?.label || sourceId} to ${targetNode.data?.label || targetId}.`,
        nodeId: sourceId,
        nodeLabel: sourceNode.data?.label || sourceId,
      })
      return
    }
    seenEdgePairs.add(pairKey)

    const ruleCheck = validateConnection(sourceNode, targetNode)
    if (!ruleCheck.valid) {
      addIssue({
        id: `edge-invalid-rule-${pairKey}`,
        severity: 'error',
        category: 'Connections',
        title: 'Unsupported resource relationship',
        message: ruleCheck.reason,
        nodeId: sourceId,
        nodeLabel: sourceNode.data?.label || sourceId,
      })
    }
  })

  // 4. Architecture-level checks
  if (nodeMap.size > 1) {
    nodeMap.forEach((node, nodeId) => {
      totalChecks += 1
      if ((degreeMap.get(nodeId) || 0) === 0) {
        const displayLabel = node.data?.label || nodeId
        addIssue({
          id: `arch-isolated-${nodeId}`,
          severity: 'warning',
          category: 'Architecture',
          title: 'Isolated component is not connected',
          message: `${displayLabel} has no incoming or outgoing connections to the rest of your architecture.`,
          nodeId,
          nodeLabel: displayLabel,
        })
      }
    })
  }

  const allNodes = Array.from(nodeMap.values())
  const hasCompute = allNodes.some((n) => (n.data?.category || '').toUpperCase() === 'COMPUTE')
  const hasDatabase = allNodes.some((n) => (n.data?.category || '').toUpperCase() === 'DATABASE')
  const hasSecurity = allNodes.some((n) => (n.data?.category || '').toUpperCase() === 'SECURITY')

  if (allNodes.length > 0) {
    totalChecks += 1
    if (!hasCompute) {
      addIssue({
        id: 'arch-no-compute',
        severity: 'suggestion',
        category: 'Architecture',
        title: 'No compute tier in design',
        message: 'Consider adding a Compute resource (Virtual Machine, Container Service, or Serverless Function) to run application workloads.',
      })
    }

    if ((hasCompute || hasDatabase) && !hasSecurity) {
      addIssue({
        id: 'arch-no-security',
        severity: 'suggestion',
        category: 'Security',
        title: 'No dedicated Security control configured',
        message: 'Consider adding a Firewall, Security Group, or IAM Role to protect your compute and data tiers.',
      })
    }
  }

  // Build per-node highest severity lookup for canvas highlighting
  const nodeStatusMap = {}
  issues.forEach((issue) => {
    if (!issue.nodeId) return
    const current = nodeStatusMap[issue.nodeId]
    if (issue.severity === 'error') {
      nodeStatusMap[issue.nodeId] = 'error'
    } else if (issue.severity === 'warning' && current !== 'error') {
      nodeStatusMap[issue.nodeId] = 'warning'
    } else if (issue.severity === 'suggestion' && !current) {
      nodeStatusMap[issue.nodeId] = 'suggestion'
    }
  })

  const errors = issues.filter((i) => i.severity === 'error').length
  const warnings = issues.filter((i) => i.severity === 'warning').length
  const suggestions = issues.filter((i) => i.severity === 'suggestion').length
  const passedChecks = Math.max(0, totalChecks - errors - warnings)

  return {
    isValid: errors === 0,
    checkedAt: new Date().toISOString(),
    summary: {
      totalChecks,
      passedChecks,
      errors,
      warnings,
      suggestions,
    },
    issues,
    nodeStatusMap,
  }
}
