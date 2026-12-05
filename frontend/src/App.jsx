import { useCallback, useEffect, useState } from "react"
import {
  fetchRoot,
  fetchReadiness,
  fetchLiveness,
  fetchDesigns,
  fetchCurrentUser,
  setAuthToken,
  setGuestMode,
  isGuestMode,
} from "./services/api"
import InfrastructureDesigner from "./pages/InfrastructureDesigner"
import PublicArchitectureViewer from "./pages/PublicArchitectureViewer"
import AuthModal from "./components/AuthModal"
import {
  applyTheme,
  getStoredTheme,
  getWorkspacePrefs,
  saveWorkspacePrefs,
} from "./utils/theme"
import "./App.css"

const navigation = [
  { id: "overview", icon: "◈", label: "Overview" },
  { id: "designer", icon: "▦", label: "Infrastructure Designer", href: "/designer" },
  { id: "simulations", icon: "⌁", label: "Simulations" },
  { id: "deployments", icon: "⇧", label: "Deployments" },
  { id: "monitoring", icon: "◉", label: "Monitoring" },
]

function StatusIndicator({ status }) {
  const isHealthy = status === "connected" || status === "alive" || status === "up"
  return (
    <span className={`status-indicator ${isHealthy ? "healthy" : "unhealthy"}`}>
      <span className="status-dot" />
      {isHealthy ? "Operational" : "Unavailable"}
    </span>
  )
}

function Dashboard() {
  const [root, setRoot] = useState(null)
  const [readiness, setReadiness] = useState(null)
  const [liveness, setLiveness] = useState(null)
  const [designs, setDesigns] = useState([])
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [activeTab, setActiveTab] = useState("overview")
  const [theme, setTheme] = useState(() => applyTheme(getStoredTheme()))
  const [prefs, setPrefs] = useState(() => getWorkspacePrefs())
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isAuthOpen, setIsAuthOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState(null)
  const [settingsSavedNote, setSettingsSavedNote] = useState("")

  const host = window.location.hostname || "127.0.0.1"
  const backendDocsUrl = `${window.location.protocol}//${host}:8000/docs`
  const grafanaUrl = `${window.location.protocol}//${host}:3000`
  const prometheusUrl = `${window.location.protocol}//${host}:9090/targets`

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark"
    setTheme(applyTheme(next))
  }

  const updatePref = (key, value) => {
    const updated = saveWorkspacePrefs({ [key]: value })
    setPrefs(updated)
    setSettingsSavedNote("Workspace preferences saved.")
    window.setTimeout(() => setSettingsSavedNote(""), 2500)
  }

  const handleSignOut = () => {
    setAuthToken("")
    setGuestMode(false)
    setCurrentUser(null)
  }

  const loadDashboard = useCallback(async () => {
    setRefreshing(true)
    const results = await Promise.allSettled([
      fetchRoot(),
      fetchReadiness(),
      fetchLiveness(),
      fetchDesigns(),
      fetchCurrentUser(),
    ])

    const nextErrors = {}
    if (results[0].status === "fulfilled") setRoot(results[0].value)
    else nextErrors.root = results[0].reason.message

    if (results[1].status === "fulfilled") setReadiness(results[1].value)
    else nextErrors.readiness = results[1].reason.message

    if (results[2].status === "fulfilled") setLiveness(results[2].value)
    else nextErrors.liveness = results[2].reason.message

    if (results[3].status === "fulfilled" && Array.isArray(results[3].value)) {
      setDesigns(results[3].value)
    }

    if (results[4].status === "fulfilled" && results[4].value) {
      setCurrentUser(results[4].value)
    } else if (isGuestMode()) {
      setCurrentUser({ full_name: "Guest Explorer", email: "guest@cloudlab.local", isGuest: true })
    }

    setErrors(nextErrors)
    setLastUpdated(new Date())
    setLoading(false)
    setRefreshing(false)
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const checks = Object.entries(readiness?.checks || {})
  const apiAlive = liveness?.status === "alive"
  const platformReady = readiness?.status === "ready"

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="brand">
          <img src="/cloudlab-logo.png" alt="CloudLab Logo" className="brand-logo-img" />
          <div className="brand-copy">
            <strong>CloudLab</strong>
            <span>Cloud Studio</span>
          </div>
        </div>

        <div className="workspace-switcher">
          <div className="workspace-avatar">CL</div>
          <div className="workspace-copy">
            <span>Workspace</span>
            <strong>{currentUser ? currentUser.full_name : "CloudLab Studio"}</strong>
          </div>
          <span className="workspace-badge">
            {currentUser?.isGuest ? "Guest" : currentUser ? "Signed In" : "Local"}
          </span>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigation.map((item) => {
            const isActive = activeTab === item.id
            const className = `nav-item ${isActive ? "active" : ""}`
            const content = (
              <>
                <span className="nav-icon">{item.icon}</span>
                <span className="nav-label">{item.label}</span>
                {item.id === "designer" && designs.length > 0 && (
                  <span className="nav-count">{designs.length}</span>
                )}
              </>
            )

            if (item.href) {
              return (
                <a href={item.href} className={className} key={item.id}>
                  {content}
                </a>
              )
            }

            return (
              <button
                type="button"
                className={className}
                key={item.id}
                onClick={() => setActiveTab(item.id)}
              >
                {content}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-section-label">ACCOUNT &amp; PREFERENCES</div>

          <button
            type="button"
            className="nav-item"
            onClick={() => setIsSettingsOpen(true)}
          >
            <span className="nav-icon">⚙</span>
            <span className="nav-label">Settings</span>
          </button>

          {currentUser ? (
            <div className="sidebar-account-card">
              <div className="sidebar-account-top" onClick={() => setIsAuthOpen(true)}>
                <div className="profile-avatar">
                  {(currentUser.full_name || "U").slice(0, 2).toUpperCase()}
                </div>
                <div className="profile-copy">
                  <strong>{currentUser.full_name}</strong>
                  <span>{currentUser.email}</span>
                </div>
              </div>
              <button type="button" className="signout-mini-btn" onClick={handleSignOut}>
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="primary-cta-btn full-width"
              onClick={() => setIsAuthOpen(true)}
            >
              Sign In / Sign Up
            </button>
          )}
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{navigation.find((n) => n.id === activeTab)?.label || "Overview"}</strong>
          </div>

          <div className="topbar-actions">
            <button type="button" className="theme-toggle-btn" onClick={toggleTheme}>
              {theme === "dark" ? "☀" : "☾"}
            </button>

            <button
              type="button"
              className="secondary-cta-btn compact"
              onClick={() => setIsAuthOpen(true)}
            >
              {currentUser ? `Account (${currentUser.full_name.split(" ")[0]})` : "Sign In / Guest"}
            </button>

            <a href="/designer" className="primary-cta-btn">
              Open Designer →
            </a>

            <button
              className="refresh-button"
              onClick={loadDashboard}
              disabled={refreshing}
              type="button"
            >
              <span className={refreshing ? "refresh-symbol spinning" : "refresh-symbol"}>↻</span>
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-section hero-banner">
            <div className="hero-left">
              <div className="eyebrow">VISUAL CLOUD ARCHITECTURE STUDIO</div>
              <h1>
                Design, Simulate &amp; Deploy Cloud Systems<span>.</span>
              </h1>
              <p>
                Build multi-tier architectures visually, validate security and
                topology rules, simulate failure scenarios, and monitor live
                telemetry from one unified workspace.
              </p>
              <div className="hero-cta-row">
                <a href="/designer" className="primary-cta-btn large">
                  ▦ Launch Infrastructure Designer
                </a>
                <button
                  type="button"
                  className="secondary-cta-btn"
                  onClick={() => setActiveTab("monitoring")}
                >
                  ◉ Observability Stack
                </button>
              </div>
            </div>

            <div className="welcome-status">
              <span className={`large-status-dot ${platformReady ? "online" : "offline"}`} />
              <div>
                <strong>
                  {loading
                    ? "Checking platform"
                    : platformReady
                      ? "All Systems Operational"
                      : "Platform needs attention"}
                </strong>
                <span>
                  {lastUpdated
                    ? `Verified ${lastUpdated.toLocaleTimeString()} · ${designs.length} saved designs`
                    : "Waiting for health check"}
                </span>
              </div>
            </div>
          </section>

          <section className="overview-grid" aria-label="Platform overview">
            <article className="overview-card">
              <div className="card-topline">
                <span className="card-icon teal">⌘</span>
                <span className="card-kicker">BACKEND API</span>
              </div>
              <div className="card-main-value">
                {loading ? "Checking..." : apiAlive ? "Online" : "Offline"}
              </div>
              <div className="card-description">
                {root?.version ? `FastAPI v${root.version}` : "FastAPI REST Engine"}
              </div>
              <div className="card-footer">
                <StatusIndicator status={apiAlive ? "alive" : "unavailable"} />
              </div>
            </article>

            <article className="overview-card">
              <div className="card-topline">
                <span className="card-icon blue">▤</span>
                <span className="card-kicker">SAVED ARCHITECTURES</span>
              </div>
              <div className="card-main-value">{designs.length}</div>
              <div className="card-description">Persisted in PostgreSQL 16</div>
              <div className="card-footer">
                <a href="/designer" className="inline-card-link">Open in Designer ↗</a>
              </div>
            </article>

            <article className="overview-card">
              <div className="card-topline">
                <span className="card-icon green">◉</span>
                <span className="card-kicker">DATABASE</span>
              </div>
              <div className="card-main-value">
                {loading
                  ? "Checking..."
                  : readiness?.checks?.postgres?.status === "connected"
                    ? "Connected"
                    : "Unavailable"}
              </div>
              <div className="card-description">PostgreSQL 16 Relational Store</div>
              <div className="card-footer">
                <StatusIndicator status={readiness?.checks?.postgres?.status || "unavailable"} />
              </div>
            </article>

            <article className="overview-card">
              <div className="card-topline">
                <span className="card-icon orange">⚡</span>
                <span className="card-kicker">CACHE &amp; QUEUE</span>
              </div>
              <div className="card-main-value">
                {loading
                  ? "Checking..."
                  : readiness?.checks?.redis?.status === "connected"
                    ? "Connected"
                    : "Unavailable"}
              </div>
              <div className="card-description">Redis 7 &amp; Background Worker</div>
              <div className="card-footer">
                <StatusIndicator status={readiness?.checks?.redis?.status || "unavailable"} />
              </div>
            </article>
          </section>

          {activeTab === "simulations" && (
            <section className="panel module-focus-panel">
              <div className="panel-heading">
                <div>
                  <div className="panel-eyebrow">INTERACTIVE SIMULATION STUDIO</div>
                  <h2>Architecture Traffic &amp; Failure Simulation</h2>
                  <p>
                    Trace end-to-end request paths, inject node/link failures, and
                    compare baseline vs. degraded topology resilience inside the Designer.
                  </p>
                </div>
                <a href="/designer" className="primary-cta-btn">Launch Simulation in Designer →</a>
              </div>
            </section>
          )}

          {activeTab === "deployments" && (
            <section className="panel module-focus-panel">
              <div className="panel-heading">
                <div>
                  <div className="panel-eyebrow">CONTROLLED DEPLOYMENT ENGINE</div>
                  <h2>Approval-Gated Container Orchestration</h2>
                  <p>
                    Generate validated deployment plans from any saved architecture,
                    approve execution, and inspect real-time background worker logs.
                  </p>
                </div>
                <a href="/designer" className="primary-cta-btn">Open Deployment Manager →</a>
              </div>
            </section>
          )}

          {activeTab === "monitoring" && (
            <section className="panel module-focus-panel">
              <div className="panel-heading">
                <div>
                  <div className="panel-eyebrow">OBSERVABILITY &amp; TELEMETRY</div>
                  <h2>Prometheus &amp; Grafana Monitoring Stack</h2>
                  <p>
                    Direct links to your live Prometheus and Grafana containers running on <code>{host}</code>.
                  </p>
                </div>
                <div className="hero-cta-row">
                  <a href={grafanaUrl} target="_blank" rel="noreferrer" className="primary-cta-btn">
                    Open Grafana (:3000) ↗
                  </a>
                  <a href={prometheusUrl} target="_blank" rel="noreferrer" className="secondary-cta-btn">
                    Open Prometheus (:9090) ↗
                  </a>
                </div>
              </div>
            </section>
          )}

          <section className="content-grid">
            <article className="panel service-panel">
              <div className="panel-heading">
                <div>
                  <div className="panel-eyebrow">INFRASTRUCTURE</div>
                  <h2>Platform services</h2>
                  <p>Live dependency health reported by your FastAPI backend.</p>
                </div>
                <span className="live-label">
                  <span className="environment-dot" />
                  Live status
                </span>
              </div>

              {loading ? (
                <div className="empty-state">Checking platform services...</div>
              ) : (
                <div className="service-list">
                  {checks.map(([name, check]) => (
                    <div className="service-row" key={name}>
                      <div className="service-symbol">
                        {name === "postgres" ? "▤" : name === "redis" ? "⚡" : "◈"}
                      </div>
                      <div className="service-details">
                        <strong>
                          {name === "postgres" ? "PostgreSQL 16" : name === "redis" ? "Redis 7" : name}
                        </strong>
                        <span>
                          {typeof check.duration_ms === "number"
                            ? `Response time: ${check.duration_ms} ms`
                            : "Backend dependency"}
                        </span>
                      </div>
                      <StatusIndicator status={check.status} />
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="panel getting-started-panel">
              <div className="panel-eyebrow">CAPABILITIES</div>
              <h2>Complete Cloud Engineering Suite.</h2>
              <p>Every module is live and synchronized with your PostgreSQL workspace.</p>

              <a href="/designer" className="roadmap-card interactive">
                <div className="roadmap-icon">◈</div>
                <div>
                  <strong>Visual Infrastructure Designer</strong>
                  <span>21 cloud components, typed connections, validation &amp; JSON/SVG/PNG export.</span>
                </div>
                <span className="active-pill">Active</span>
              </a>

              <a href="/designer" className="roadmap-card interactive">
                <div className="roadmap-icon">⌁</div>
                <div>
                  <strong>Interactive Simulation &amp; AI Advisor</strong>
                  <span>End-to-end traffic tracing, failure injection, and architecture scoring.</span>
                </div>
                <span className="active-pill">Active</span>
              </a>

              <button
                type="button"
                className="roadmap-card interactive"
                onClick={() => setActiveTab("monitoring")}
              >
                <div className="roadmap-icon">◉</div>
                <div>
                  <strong>Observability &amp; Controlled Deployment</strong>
                  <span>Approval-gated worker execution with Prometheus &amp; Grafana telemetry.</span>
                </div>
                <span className="active-pill">Active</span>
              </button>
            </article>
          </section>

          <section className="bottom-grid">
            <article className="panel platform-message">
              <div className="message-icon">✦</div>
              <div>
                <h3>One workspace for your cloud journey.</h3>
                <p>
                  Sign in with your account or Google ID to save your progress across
                  sessions, or explore freely in Guest Mode.
                </p>
              </div>
            </article>

            <article className="panel api-panel">
              <div>
                <div className="panel-eyebrow">DEVELOPER RESOURCE</div>
                <h3>Backend API documentation</h3>
                <p>Explore interactive Swagger UI endpoints on port 8000.</p>
              </div>
              <a href={backendDocsUrl} target="_blank" rel="noreferrer">
                Open API docs ↗
              </a>
            </article>
          </section>
        </div>
      </main>

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onAuthenticated={(user) => {
          setCurrentUser(user)
          loadDashboard()
        }}
      />

      {isSettingsOpen && (
        <div className="design-modal-backdrop" role="dialog" aria-modal="true" aria-label="Workspace Settings">
          <div className="design-modal">
            <div className="design-modal-header">
              <div>
                <span className="config-eyebrow">PLATFORM PREFERENCES</span>
                <h3>Workspace &amp; Appearance Settings</h3>
              </div>
              <button type="button" className="config-close-btn" onClick={() => setIsSettingsOpen(false)}>✕</button>
            </div>

            {settingsSavedNote && (
              <div className="canvas-feedback success" role="status">
                <span>{settingsSavedNote}</span>
              </div>
            )}

            <div className="design-modal-body">
              <div className="settings-row">
                <div>
                  <strong>Color Theme</strong>
                  <small>Switch between Dark Mode and Light Mode across all views.</small>
                </div>
                <button type="button" className="theme-toggle-btn" onClick={toggleTheme}>
                  {theme === "dark" ? "☀ Light" : "☾ Dark"}
                </button>
              </div>

              <div className="settings-row">
                <div>
                  <strong>Auto-Preserve Working Canvas</strong>
                  <small>Automatically reload your active design when navigating between Overview and Designer.</small>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.autoRestoreCanvas}
                  onChange={(e) => updatePref("autoRestoreCanvas", e.target.checked)}
                />
              </div>

              <div className="settings-row">
                <div>
                  <strong>Show Compact Canvas MiniMap</strong>
                  <small>Display a compact overview map in the bottom-right corner of the canvas.</small>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.showMinimap}
                  onChange={(e) => updatePref("showMinimap", e.target.checked)}
                />
              </div>

              <div className="config-actions">
                <button type="button" className="primary-cta-btn" onClick={() => setIsSettingsOpen(false)}>
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function App() {
  useEffect(() => {
    applyTheme(getStoredTheme())
  }, [])

  const pathname = window.location.pathname
  if (pathname.startsWith("/shared/")) {
    const token = decodeURIComponent(pathname.slice("/shared/".length))
    return <PublicArchitectureViewer token={token} />
  }

  return pathname === "/designer" ? <InfrastructureDesigner /> : <Dashboard />
}

export default App
