import { useCallback, useEffect, useState } from 'react'
import {
  createDesignShare,
  fetchDesignShares,
  revokeDesignShare,
} from '../services/api'

const EXPIRATION_OPTIONS = [
  { label: '24 Hours', hours: 24 },
  { label: '7 Days (Recommended)', hours: 168 },
  { label: '30 Days', hours: 720 },
  { label: 'No Expiration', hours: null },
]

function legacyCopy(text) {
  return new Promise((resolve, reject) => {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.top = '-9999px'
    textarea.style.left = '-9999px'
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    textarea.setSelectionRange(0, text.length)
    try {
      const ok = document.execCommand('copy')
      document.body.removeChild(textarea)
      if (ok) resolve()
      else reject(new Error('Copy command was rejected'))
    } catch (err) {
      document.body.removeChild(textarea)
      reject(err)
    }
  })
}

function copyTextWithFallback(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return copyTextWithFallback(text).catch(() => legacyCopy(text))
  }
  return legacyCopy(text)
}

function ShareManagementModal({ isOpen, designId, designName, onClose }) {
  const [shares, setShares] = useState([])
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [revokingId, setRevokingId] = useState(null)
  const [expiresInHours, setExpiresInHours] = useState(168)
  const [latestCreatedUrl, setLatestCreatedUrl] = useState('')
  const [copiedKey, setCopiedKey] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const loadShares = useCallback(async () => {
    if (!designId) return
    setLoading(true)
    setErrorMessage('')
    try {
      const items = await fetchDesignShares(designId)
      setShares(items)
    } catch (err) {
      setErrorMessage(err.message || 'Unable to load share links.')
    } finally {
      setLoading(false)
    }
  }, [designId])

  useEffect(() => {
    if (isOpen && designId) {
      setLatestCreatedUrl('')
      setCopiedKey('')
      loadShares()
    }
  }, [designId, isOpen, loadShares])

  if (!isOpen || !designId) return null

  const buildFullUrl = (sharePath) => `${window.location.origin}${sharePath}`

  const handleCopyText = async (text, key) => {
    try {
      await copyTextWithFallback(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(''), 2200)
    } catch {
      setErrorMessage('Clipboard access blocked. Please copy the link manually.')
    }
  }

  const handleCreateShare = async (event) => {
    event.preventDefault()
    setCreating(true)
    setErrorMessage('')
    try {
      const created = await createDesignShare(designId, {
        permission: 'viewer',
        expires_in_hours: expiresInHours,
      })
      const fullUrl = buildFullUrl(created.share_path)
      setLatestCreatedUrl(fullUrl)
      await loadShares()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to generate share link.')
    } finally {
      setCreating(false)
    }
  }

  const handleRevoke = async (shareId) => {
    setRevokingId(shareId)
    setErrorMessage('')
    try {
      await revokeDesignShare(designId, shareId)
      await loadShares()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to revoke share link.')
    } finally {
      setRevokingId(null)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="design-modal share-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Architecture Share Management"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="design-modal-header">
          <div>
            <span className="config-eyebrow">COLLABORATION &amp; ACCESS CONTROL</span>
            <h3>Share &ldquo;{designName}&rdquo;</h3>
          </div>
          <button
            type="button"
            className="config-close-btn"
            onClick={onClose}
            aria-label="Close share dialog"
          >
            ✕
          </button>
        </div>

        <form className="design-form" onSubmit={handleCreateShare}>
          <div className="share-controls-row">
            <label className="config-field">
              <span>Access Permission</span>
              <input type="text" value="Read-Only Guest Viewer" disabled />
            </label>

            <label className="config-field">
              <span>Link Expiration</span>
              <select
                value={expiresInHours === null ? 'never' : String(expiresInHours)}
                onChange={(e) =>
                  setExpiresInHours(
                    e.target.value === 'never' ? null : Number(e.target.value),
                  )
                }
              >
                {EXPIRATION_OPTIONS.map((opt) => (
                  <option
                    key={opt.label}
                    value={opt.hours === null ? 'never' : String(opt.hours)}
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {latestCreatedUrl && (
            <div className="share-generated-box">
              <div className="share-generated-label">
                NEW SHAREABLE GUEST LINK (SAVE OR COPY NOW)
              </div>
              <div className="share-generated-row">
                <input
                  type="text"
                  readOnly
                  value={latestCreatedUrl}
                  onFocus={(e) => e.target.select()}
                />
                <button
                  type="button"
                  className="canvas-action primary"
                  onClick={() => handleCopyText(latestCreatedUrl, 'latest')}
                >
                  {copiedKey === 'latest' ? 'Copied ✓' : 'Copy Link'}
                </button>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="modal-error-banner">{errorMessage}</div>
          )}

          <div className="config-actions">
            <button
              type="button"
              className="canvas-action secondary"
              onClick={onClose}
            >
              Close
            </button>
            <button
              type="submit"
              className="canvas-action primary"
              disabled={creating}
            >
              {creating ? 'Generating...' : 'Generate Share Link'}
            </button>
          </div>
        </form>

        <div className="share-list-section">
          <div className="share-list-title">
            Existing Share Links ({shares.length})
          </div>

          {loading ? (
            <div className="empty-saved-state">Loading share links...</div>
          ) : shares.length === 0 ? (
            <div className="empty-saved-state">
              No share links created yet. Generate a read-only link above to
              collaborate safely.
            </div>
          ) : (
            <div className="saved-design-list">
              {(Array.isArray(shares) ? shares : []).map((item) => (
                <div className="saved-design-item" key={item.id}>
                  <div className="saved-design-meta">
                    <div className="saved-design-title-row">
                      <strong>Token {item.token_preview}</strong>
                      <span className={`share-status-pill ${item.status}`}>
                        {item.status.toUpperCase()}
                      </span>
                      <span className="design-id-pill">{item.permission}</span>
                    </div>
                    <small>
                      Created {new Date(item.created_at).toLocaleString()} ·{' '}
                      {item.expires_at
                        ? `Expires ${new Date(item.expires_at).toLocaleString()}`
                        : 'Never expires'}
                    </small>
                  </div>

                  <div className="saved-design-actions">
                    {item.status === 'active' && (
                      <button
                        type="button"
                        className="canvas-action danger"
                        disabled={revokingId === item.id}
                        onClick={() => handleRevoke(item.id)}
                      >
                        {revokingId === item.id ? 'Revoking...' : 'Revoke'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default ShareManagementModal
