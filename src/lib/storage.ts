import { AppState, Property, StrataDocument } from '@/types'
import { generateId } from './utils'

const STORAGE_KEY = 'stratalens_v1'
const CURRENT_VERSION = 1

function getDefaultState(): AppState {
  return {
    properties: {},
    documents: {},
    version: CURRENT_VERSION,
  }
}

export function getAppState(): AppState {
  if (typeof window === 'undefined') return getDefaultState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return getDefaultState()
    const parsed = JSON.parse(raw) as AppState
    // Run migrations if needed
    if (!parsed.version || parsed.version < CURRENT_VERSION) {
      return migrateState(parsed)
    }
    return parsed
  } catch {
    return getDefaultState()
  }
}

function migrateState(state: Partial<AppState>): AppState {
  // Future migrations go here
  return {
    properties: state.properties ?? {},
    documents: state.documents ?? {},
    version: CURRENT_VERSION,
  }
}

export function saveAppState(state: AppState): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  window.dispatchEvent(new Event('stratalens_update'))
}

// ─── Property operations ───────────────────────────────────────────────────

export function createProperty(
  data: Omit<Property, 'id' | 'createdAt' | 'updatedAt' | 'documentIds'>
): Property {
  const state = getAppState()
  const now = new Date().toISOString()
  const property: Property = {
    ...data,
    id: generateId(),
    createdAt: now,
    updatedAt: now,
    documentIds: [],
  }
  state.properties[property.id] = property
  saveAppState(state)
  return property
}

export function getProperty(id: string): Property | null {
  const state = getAppState()
  return state.properties[id] ?? null
}

export function listProperties(): Property[] {
  const state = getAppState()
  return Object.values(state.properties).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  )
}

export function updateProperty(id: string, updates: Partial<Omit<Property, 'id' | 'createdAt'>>): void {
  const state = getAppState()
  if (!state.properties[id]) return
  state.properties[id] = {
    ...state.properties[id],
    ...updates,
    updatedAt: new Date().toISOString(),
  }
  saveAppState(state)
}

export function deleteProperty(id: string): void {
  const state = getAppState()
  const property = state.properties[id]
  if (!property) return
  // Delete all associated documents
  for (const docId of property.documentIds) {
    delete state.documents[docId]
  }
  delete state.properties[id]
  saveAppState(state)
}

// ─── Document operations ───────────────────────────────────────────────────

export function createDocument(
  data: Omit<StrataDocument, 'id' | 'uploadedAt'>
): StrataDocument {
  const state = getAppState()
  const document: StrataDocument = {
    ...data,
    id: generateId(),
    uploadedAt: new Date().toISOString(),
  }
  state.documents[document.id] = document
  // Add to property's documentIds
  if (state.properties[data.propertyId]) {
    state.properties[data.propertyId].documentIds.push(document.id)
    state.properties[data.propertyId].updatedAt = new Date().toISOString()
  }
  saveAppState(state)
  return document
}

export function getDocument(id: string): StrataDocument | null {
  const state = getAppState()
  return state.documents[id] ?? null
}

export function listDocumentsByProperty(propertyId: string): StrataDocument[] {
  const state = getAppState()
  const property = state.properties[propertyId]
  if (!property) return []
  return property.documentIds
    .map((id) => state.documents[id])
    .filter(Boolean)
}

export function updateDocument(id: string, updates: Partial<StrataDocument>): void {
  const state = getAppState()
  if (!state.documents[id]) return
  state.documents[id] = { ...state.documents[id], ...updates }
  saveAppState(state)
}

export function deleteDocument(id: string): void {
  const state = getAppState()
  const doc = state.documents[id]
  if (!doc) return
  delete state.documents[id]
  // Remove from property's documentIds
  if (state.properties[doc.propertyId]) {
    state.properties[doc.propertyId].documentIds = state.properties[
      doc.propertyId
    ].documentIds.filter((did) => did !== id)
    state.properties[doc.propertyId].updatedAt = new Date().toISOString()
  }
  saveAppState(state)
}
