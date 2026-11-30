import { useMemo, useState } from 'react'
import {
  ARCHITECTURE_TEMPLATES,
  TEMPLATE_CATEGORIES,
} from '../data/architectureTemplates'
import './TemplateLibraryModal.css'

function TemplateLibraryModal({ isOpen, onLoadTemplate, onClose }) {
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    ARCHITECTURE_TEMPLATES[0]?.id || '',
  )

  const filteredTemplates = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return ARCHITECTURE_TEMPLATES.filter((tpl) => {
      const matchesCategory =
        selectedCategory === 'All' || tpl.category === selectedCategory
      if (!matchesCategory) return false
      if (!query) return true
      return (
        tpl.name.toLowerCase().includes(query) ||
        tpl.summary.toLowerCase().includes(query) ||
        tpl.provider.toLowerCase().includes(query) ||
        tpl.tags.some((tag) => tag.toLowerCase().includes(query))
      )
    })
  }, [searchQuery, selectedCategory])

  const activeTemplate = useMemo(() => {
    return (
      filteredTemplates.find((tpl) => tpl.id === selectedTemplateId) ||
      filteredTemplates[0] ||
      null
    )
  }, [filteredTemplates, selectedTemplateId])

  if (!isOpen) return null

  const nodes = activeTemplate?.document?.design?.nodes || []
  const edges = activeTemplate?.document?.design?.edges || []

  return (
    <div
      className="template-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-library-title"
    >
      <div className="template-modal">
        <header className="template-modal-header">
          <div>
            <span className="config-eyebrow">STARTER BLUEPRINTS</span>
            <h2 id="template-library-title">Architecture Template Library</h2>
            <p>
              Select a pre-validated cloud architecture blueprint, inspect its
              topology, and load it as an editable unsaved draft.
            </p>
          </div>

          <button
            type="button"
            className="config-close-btn"
            onClick={onClose}
            aria-label="Close template library"
          >
            ✕
          </button>
        </header>

        <div className="template-toolbar">
          <div className="template-categories" role="tablist">
            {TEMPLATE_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={selectedCategory === category}
                className={`template-cat-btn ${
                  selectedCategory === category ? 'active' : ''
                }`}
                onClick={() => setSelectedCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>

          <label className="template-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search AWS, Azure, Serverless, Hybrid..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>
        </div>

        <div className="template-modal-body">
          <div className="template-list">
            {filteredTemplates.length === 0 ? (
              <div className="template-empty">
                No architecture templates match your current filter.
              </div>
            ) : (
              filteredTemplates.map((tpl) => {
                const tplNodes = tpl.document.design.nodes
                const tplEdges = tpl.document.design.edges
                const isSelected = activeTemplate?.id === tpl.id

                return (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`template-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedTemplateId(tpl.id)}
                  >
                    <div className="template-card-top">
                      <span className="template-provider-badge">
                        {tpl.provider}
                      </span>
                      <span className="template-difficulty">
                        {tpl.difficulty}
                      </span>
                    </div>

                    <h3>{tpl.name}</h3>
                    <p>{tpl.summary}</p>

                    <div className="template-card-meta">
                      <span>{tplNodes.length} resources</span>
                      <span>·</span>
                      <span>{tplEdges.length} connections</span>
                    </div>
                  </button>
                )
              })
            )}
          </div>

          <aside className="template-preview-pane">
            {activeTemplate ? (
              <>
                <div className="template-preview-head">
                  <span className="config-eyebrow">BLUEPRINT PREVIEW</span>
                  <h3>{activeTemplate.name}</h3>
                  <p>{activeTemplate.document.design.description}</p>
                </div>

                <div className="template-preview-stats">
                  <div>
                    <strong>{nodes.length}</strong>
                    <span>Resources</span>
                  </div>
                  <div>
                    <strong>{edges.length}</strong>
                    <span>Connections</span>
                  </div>
                  <div>
                    <strong>{activeTemplate.provider}</strong>
                    <span>Target Cloud</span>
                  </div>
                </div>

                <div className="template-resource-list">
                  <span className="template-list-label">
                    INCLUDED COMPONENTS
                  </span>
                  <ul>
                    {nodes.map((node) => (
                      <li key={node.id}>
                        <span className="template-res-icon">
                          {node.data.icon}
                        </span>
                        <div>
                          <strong>{node.data.label}</strong>
                          <small>{node.data.category}</small>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="template-safety-box">
                  <strong>Safe Draft Loading</strong>
                  <p>
                    Loading this blueprint replaces the active canvas with a
                    new unsaved draft. Your existing saved PostgreSQL designs
                    will not be modified.
                  </p>
                </div>
              </>
            ) : (
              <div className="template-empty">
                Select a template on the left to preview its resources.
              </div>
            )}
          </aside>
        </div>

        <footer className="template-modal-footer">
          <button
            type="button"
            className="canvas-action secondary"
            onClick={onClose}
          >
            Cancel
          </button>

          <button
            type="button"
            className="canvas-action primary"
            disabled={!activeTemplate}
            onClick={() => activeTemplate && onLoadTemplate(activeTemplate)}
          >
            Load Template into Canvas
          </button>
        </footer>
      </div>
    </div>
  )
}

export default TemplateLibraryModal
