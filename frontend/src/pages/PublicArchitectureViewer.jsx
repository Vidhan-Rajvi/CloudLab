import { useEffect, useMemo, useState } from 'react'
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import InfrastructureNode from '../components/InfrastructureNode'
import { fetchSharedArchitecture } from '../services/api'
import './InfrastructureDesigner.css'

const nodeTypes = {
  infrastructure: InfrastructureNode,
}

function PublicViewerContent({ token }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sharedData, setSharedData] = useState(null)
  const [selectedNodeId, setSelectedNodeId] = useState(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')

    fetchSharedArchitecture(token)
      .then((res) => {
        if (!cancelled) {
          setSharedData(res)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Unable to load shared architecture.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [token])

  const nodes = useMemo(
    () =>
      (sharedData?.design?.nodes || []).map((node) => ({
        ...node,
        type: node.type || 'infrastructure',
        draggable: false,
        connectable: false,
        data: {
          ...node.data,
          validationStatus: null,
        },
      })),
    [sharedData],
  )

  const edges = useMemo(
    () =>
      (sharedData?.design?.edges || []).map((edge) => ({
        ...edge,
        type: edge.type || 'smoothstep',
        animated: true,
        selectable: false,
      })),
    [sharedData],
  )

  const inspectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId],
  )

  return (
    <div className="designer-shell">
      <header className="designer-topbar">
        <div className="designer-topbar-left">
          <a href="/" className="back-link" title="Back to CloudLab Overview">
            ←
          </a>
          <div className="designer-brand">
            <div className="designer-brand-badge">C</div>
            <div>
              <strong>CloudLab</strong>
              <span>Shared Architecture Viewer</span>
            </div>
          </div>
        </div>

        <div className="designer-topbar-center">
          <span className="design-status-dot" />
          <strong className="shared-viewer-title">
            {sharedData?.design?.name || 'Shared Infrastructure'}
          </strong>
          <span className="design-id-pill">Read-Only Guest Access</span>
        </div>

        <div className="designer-topbar-right">
          <a href="/designer" className="canvas-action primary">
            Open Designer
          </a>
        </div>
      </header>

      <div className="shared-viewer-body">
        {loading ? (
          <div className="shared-viewer-state">
            <h2>Loading shared architecture...</h2>
            <p>Verifying access token and retrieving read-only topology.</p>
          </div>
        ) : error ? (
          <div className="shared-viewer-state error">
            <span className="draft-recovery-badge">ACCESS DENIED</span>
            <h2>Unable to open shared architecture</h2>
            <p>{error}</p>
            <a href="/" className="canvas-action primary">
              Return to CloudLab
            </a>
          </div>
        ) : (
          <div className="shared-viewer-workspace">
            <div className="shared-viewer-banner">
              <div>
                <strong>{sharedData.design.name}</strong>
                <span>
                  {sharedData.design.description ||
                    'Shared in read-only guest mode. Editing, saving, and deployment actions are disabled.'}
                </span>
              </div>
              <small>
                {nodes.length} resources · {edges.length} connections
                {sharedData.expires_at
                  ? ` · Expires ${new Date(sharedData.expires_at).toLocaleString()}`
                  : ''}
              </small>
            </div>

            <div className="shared-viewer-canvas-grid">
              <div className="canvas-stage shared-stage">
                <ReactFlow
                  nodes={nodes}
                  edges={edges}
                  nodeTypes={nodeTypes}
                  nodesDraggable={false}
                  nodesConnectable={false}
                  elementsSelectable={true}
                  deleteKeyCode={null}
                  onNodeClick={(_event, node) => setSelectedNodeId(node.id)}
                  onPaneClick={() => setSelectedNodeId(null)}
                  fitView
                  fitViewOptions={{ padding: 0.2 }}
                >
                  <Background gap={20} size={1} color="rgba(148, 163, 184, 0.14)" />
                  <Controls showInteractive={false} />
                  <MiniMap pannable zoomable />
                </ReactFlow>
              </div>

              {inspectedNode && (
                <aside className="config-panel">
                  <div className="config-panel-header">
                    <div>
                      <span className="config-eyebrow">
                        {inspectedNode.data.category} · READ-ONLY
                      </span>
                      <h3>{inspectedNode.data.label}</h3>
                    </div>
                    <button
                      type="button"
                      className="config-close-btn"
                      onClick={() => setSelectedNodeId(null)}
                    >
                      ✕
                    </button>
                  </div>
                  <div className="config-form">
                    {Object.entries(inspectedNode.data.config || {}).map(
                      ([key, val]) => (
                        <div className="config-field" key={key}>
                          <span>{key}</span>
                          <input type="text" value={String(val)} readOnly />
                        </div>
                      ),
                    )}
                  </div>
                </aside>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function PublicArchitectureViewer({ token }) {
  return (
    <ReactFlowProvider>
      <PublicViewerContent token={token} />
    </ReactFlowProvider>
  )
}

export default PublicArchitectureViewer
