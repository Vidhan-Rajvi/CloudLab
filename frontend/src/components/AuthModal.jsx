import { useState } from "react"
import { loginUser, loginWithGoogle, registerUser, setGuestMode } from "../services/api"

function AuthModal({ isOpen, onClose, onAuthenticated }) {
  const [tab, setTab] = useState("signin")
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [googleEmail, setGoogleEmail] = useState("")
  const [googleName, setGoogleName] = useState("")
  const [showGoogleForm, setShowGoogleForm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  if (!isOpen) return null

  const handleSignIn = async (e) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const res = await loginUser({ email: email.trim(), password })
      onAuthenticated(res.user)
      onClose()
    } catch (err) {
      setError(err.message || "Unable to sign in. Check your email and password.")
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const res = await registerUser({
        full_name: fullName.trim() || email.split("@")[0],
        email: email.trim(),
        password,
      })
      onAuthenticated(res.user)
      onClose()
    } catch (err) {
      setError(err.message || "Unable to create account.")
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const res = await loginWithGoogle({
        email: googleEmail.trim(),
        full_name: googleName.trim() || googleEmail.split("@")[0],
      })
      onAuthenticated(res.user)
      onClose()
    } catch (err) {
      setError(err.message || "Google sign-in failed.")
    } finally {
      setLoading(false)
    }
  }

  const handleGuestMode = () => {
    setGuestMode(true)
    onAuthenticated({ full_name: "Guest Explorer", email: "guest@cloudlab.local", isGuest: true })
    onClose()
  }

  return (
    <div className="design-modal-backdrop" role="dialog" aria-modal="true" aria-label="Account Sign In">
      <div className="design-modal auth-modal-card">
        <div className="design-modal-header">
          <div>
            <span className="config-eyebrow">CLOUDLAB ACCOUNT ACCESS</span>
            <h3>{tab === "signin" ? "Sign In to Continue" : "Create New Account"}</h3>
          </div>
          <button type="button" className="config-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="design-modal-tabs">
          <button
            type="button"
            className={`design-tab ${tab === "signin" ? "active" : ""}`}
            onClick={() => { setTab("signin"); setShowGoogleForm(false); setError("") }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`design-tab ${tab === "signup" ? "active" : ""}`}
            onClick={() => { setTab("signup"); setShowGoogleForm(false); setError("") }}
          >
            New Sign Up
          </button>
        </div>

        {error && <div className="config-error">{error}</div>}

        <div className="design-modal-body">
          {!showGoogleForm ? (
            <>
              <button
                type="button"
                className="google-auth-btn"
                onClick={() => { setShowGoogleForm(true); setError("") }}
              >
                <span className="google-g-badge">G</span>
                Sign In with Google ID
              </button>

              <div className="auth-divider"><span>or enter account details</span></div>

              <form className="auth-form-stack" onSubmit={tab === "signin" ? handleSignIn : handleRegister}>
                {tab === "signup" && (
                  <label className="config-field">
                    <span>Full Name *</span>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                    />
                  </label>
                )}

                <label className="config-field">
                  <span>Email Address *</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                  />
                </label>

                <label className="config-field">
                  <span>Password *</span>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password (min 4 chars)"
                  />
                </label>

                <button type="submit" className="primary-cta-btn full-width" disabled={loading}>
                  {loading
                    ? "Please wait..."
                    : tab === "signin"
                      ? "Sign In & Resume Workspace"
                      : "Create Account"}
                </button>
              </form>
            </>
          ) : (
            <form className="auth-form-stack" onSubmit={handleGoogleSubmit}>
              <label className="config-field">
                <span>Google Email ID *</span>
                <input
                  type="email"
                  required
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  placeholder="your.id@gmail.com"
                />
              </label>

              <label className="config-field">
                <span>Name (Optional)</span>
                <input
                  type="text"
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  placeholder="Display name"
                />
              </label>

              <div className="config-actions">
                <button
                  type="button"
                  className="secondary-cta-btn"
                  onClick={() => setShowGoogleForm(false)}
                >
                  ← Back
                </button>
                <button type="submit" className="primary-cta-btn" disabled={loading}>
                  {loading ? "Signing in..." : "Continue with Google"}
                </button>
              </div>
            </form>
          )}

          <div className="guest-mode-box">
            <div>
              <strong>Guest / Practice Mode</strong>
              <small>Use the lab right away without credentials.</small>
            </div>
            <button type="button" className="secondary-cta-btn" onClick={handleGuestMode}>
              Guest Mode
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AuthModal
