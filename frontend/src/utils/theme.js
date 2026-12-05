const THEME_KEY = "cloudlab-ui-theme"
const PREFS_KEY = "cloudlab-workspace-prefs"

export function getStoredTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_KEY)
    return saved === "light" ? "light" : "dark"
  } catch {
    return "dark"
  }
}

export function applyTheme(theme) {
  const normalized = theme === "light" ? "light" : "dark"
  try {
    window.localStorage.setItem(THEME_KEY, normalized)
  } catch {
    // ignore storage errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", normalized)
  }
  return normalized
}

export function getWorkspacePrefs() {
  const defaults = {
    autoRestoreCanvas: true,
    showMinimap: true,
    defaultRegion: "us-east-1",
  }
  try {
    const raw = window.localStorage.getItem(PREFS_KEY)
    if (!raw) return defaults
    return { ...defaults, ...JSON.parse(raw) }
  } catch {
    return defaults
  }
}

export function saveWorkspacePrefs(nextPrefs) {
  const merged = { ...getWorkspacePrefs(), ...nextPrefs }
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(merged))
  } catch {
    // ignore storage errors
  }
  return merged
}
