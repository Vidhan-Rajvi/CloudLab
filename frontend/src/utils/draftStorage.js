import {
  sanitizeSnapshotEdges,
  sanitizeSnapshotNodes,
} from './designHistory.js'

const DB_NAME = 'cloudlab_designer_drafts'
const DB_VERSION = 1
const STORE_NAME = 'drafts'
const ACTIVE_DRAFT_KEY = 'active-canvas-draft'

let memoryFallbackStore = new Map()

function hasIndexedDB() {
  return (
    typeof window !== 'undefined' &&
    typeof window.indexedDB !== 'undefined' &&
    window.indexedDB !== null
  )
}

function openDraftDatabase() {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error || new Error('Failed to open IndexedDB draft store.'))
  })
}

export function buildDraftRecord({
  sourceDesignId = null,
  name = 'Untitled Architecture',
  description = '',
  nodes = [],
  edges = [],
  savedAt = new Date().toISOString(),
}) {
  return {
    id: ACTIVE_DRAFT_KEY,
    sourceDesignId: sourceDesignId ?? null,
    name: String(name || 'Untitled Architecture').trim() || 'Untitled Architecture',
    description: String(description || ''),
    nodes: sanitizeSnapshotNodes(nodes),
    edges: sanitizeSnapshotEdges(edges),
    savedAt,
  }
}

export function isDraftMeaningful(draft) {
  if (!draft || !Array.isArray(draft.nodes)) return false
  if (draft.nodes.length === 0 && (draft.edges || []).length === 0) return false
  return true
}

export async function saveLocalDraft(payload) {
  const record = buildDraftRecord(payload)

  if (!hasIndexedDB()) {
    memoryFallbackStore.set(ACTIVE_DRAFT_KEY, record)
    return record
  }

  const db = await openDraftDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    store.put(record)

    tx.oncomplete = () => {
      db.close()
      resolve(record)
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error || new Error('Failed to save local draft in IndexedDB.'))
    }
  })
}

export async function loadLocalDraft() {
  if (!hasIndexedDB()) {
    return memoryFallbackStore.get(ACTIVE_DRAFT_KEY) || null
  }

  const db = await openDraftDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const request = store.get(ACTIVE_DRAFT_KEY)

    request.onsuccess = () => {
      db.close()
      resolve(request.result || null)
    }
    request.onerror = () => {
      db.close()
      reject(request.error || new Error('Failed to read local draft from IndexedDB.'))
    }
  })
}

export async function clearLocalDraft() {
  if (!hasIndexedDB()) {
    memoryFallbackStore.delete(ACTIVE_DRAFT_KEY)
    return
  }

  const db = await openDraftDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    store.delete(ACTIVE_DRAFT_KEY)

    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error || new Error('Failed to clear local draft from IndexedDB.'))
    }
  })
}
