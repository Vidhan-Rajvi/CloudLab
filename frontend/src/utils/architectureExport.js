import { toPng, toSvg } from 'html-to-image'

export const ARCHITECTURE_FORMAT = 'cloudlab-architecture'
export const ARCHITECTURE_VERSION = 1

function roundCoordinate(value) {
  return Math.round(value * 100) / 100
}

function sanitizeFilename(filename) {
  return (
    String(filename || 'cloudlab-architecture')
      .trim()
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'cloudlab-architecture'
  )
}

function triggerDataUrlDownload(dataUrl, fullFilename) {
  const anchor = window.document.createElement('a')
  anchor.href = dataUrl
  anchor.download = fullFilename
  anchor.style.display = 'none'

  window.document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}

export function createArchitectureDocument({
  name = 'Untitled Architecture',
  description = '',
  nodes = [],
  edges = [],
}) {
  return {
    format: ARCHITECTURE_FORMAT,
    version: ARCHITECTURE_VERSION,
    exportedAt: new Date().toISOString(),
    design: {
      name: String(name).trim() || 'Untitled Architecture',
      description: String(description),
      nodes: nodes.map((node) => {
        const data = { ...node.data }

        delete data.validationStatus

        return {
          id: node.id,
          type: node.type || 'infrastructure',
          position: {
            x: roundCoordinate(node.position.x),
            y: roundCoordinate(node.position.y),
          },
          data,
        }
      }),
      edges: edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: edge.sourceHandle || null,
        targetHandle: edge.targetHandle || null,
        label: edge.label || '',
        type: edge.type || 'smoothstep',
        animated: edge.animated ?? true,
        ...(edge.markerEnd ? { markerEnd: edge.markerEnd } : {}),
        ...(edge.style ? { style: edge.style } : {}),
      })),
    },
  }
}

export function downloadArchitectureJSON(document, filename) {
  const safeFilename = sanitizeFilename(filename)

  const blob = new Blob(
    [JSON.stringify(document, null, 2)],
    { type: 'application/json' },
  )

  const url = URL.createObjectURL(blob)
  triggerDataUrlDownload(url, `${safeFilename}.json`)
  URL.revokeObjectURL(url)
}

function captureFilter(node) {
  if (!(node instanceof HTMLElement)) return true
  const excludedClasses = [
    'react-flow__controls',
    'react-flow__minimap',
    'react-flow__panel',
    'react-flow__attribution',
  ]
  return !excludedClasses.some((cls) => node.classList?.contains(cls))
}

export async function downloadArchitectureSVG(canvasElement, filename) {
  if (!canvasElement) {
    throw new Error('Architecture canvas is not available for SVG export.')
  }

  const safeFilename = sanitizeFilename(filename)
  const dataUrl = await toSvg(canvasElement, {
    backgroundColor: '#0b1120',
    filter: captureFilter,
  })

  triggerDataUrlDownload(dataUrl, `${safeFilename}.svg`)
}

export async function downloadArchitecturePNG(canvasElement, filename) {
  if (!canvasElement) {
    throw new Error('Architecture canvas is not available for PNG export.')
  }

  const safeFilename = sanitizeFilename(filename)
  const dataUrl = await toPng(canvasElement, {
    backgroundColor: '#0b1120',
    pixelRatio: 2,
    filter: captureFilter,
  })

  triggerDataUrlDownload(dataUrl, `${safeFilename}.png`)
}
