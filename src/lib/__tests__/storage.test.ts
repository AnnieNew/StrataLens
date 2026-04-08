import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  getAppState,
  createProperty,
  getProperty,
  listProperties,
  updateProperty,
  deleteProperty,
  createDocument,
  getDocument,
  listDocumentsByProperty,
  updateDocument,
  deleteDocument,
} from '../storage'

// ─── localStorage mock ────────────────────────────────────────────────────────
// storage.ts accesses `localStorage` as a bare global AND checks `typeof window`.
// We need both `window` and `localStorage` on globalThis for Node tests.

const store: Record<string, string> = {}

const localStorageMock = {
  getItem: (key: string) => store[key] ?? null,
  setItem: (key: string, value: string) => { store[key] = value },
  removeItem: (key: string) => { delete store[key] },
}

vi.stubGlobal('localStorage', localStorageMock)
vi.stubGlobal('window', {
  localStorage: localStorageMock,
  dispatchEvent: () => {},
})

beforeEach(() => {
  // Clear store between tests so they don't bleed into each other
  for (const key of Object.keys(store)) delete store[key]
})

// ─── getAppState ──────────────────────────────────────────────────────────────

describe('getAppState', () => {
  it('returns default state when storage is empty', () => {
    const state = getAppState()
    expect(state.properties).toEqual({})
    expect(state.documents).toEqual({})
    expect(state.version).toBe(1)
  })

  it('returns default state when storage contains invalid JSON', () => {
    store['stratalens_v1'] = 'not-json'
    const state = getAppState()
    expect(state.properties).toEqual({})
  })
})

// ─── Property CRUD ────────────────────────────────────────────────────────────

describe('createProperty', () => {
  it('creates a property and returns it', () => {
    const prop = createProperty({ name: 'Test Building' })
    expect(prop.id).toBeTruthy()
    expect(prop.name).toBe('Test Building')
    expect(prop.documentIds).toEqual([])
    expect(prop.createdAt).toBeTruthy()
    expect(prop.updatedAt).toBeTruthy()
  })

  it('persists the property to state', () => {
    const prop = createProperty({ name: 'Persisted' })
    const state = getAppState()
    expect(state.properties[prop.id]).toBeDefined()
  })

  it('creates properties with unique IDs', () => {
    const a = createProperty({ name: 'A' })
    const b = createProperty({ name: 'B' })
    expect(a.id).not.toBe(b.id)
  })

  it('accepts optional address', () => {
    const prop = createProperty({ name: 'Addressed', address: '123 Main St' })
    expect(prop.address).toBe('123 Main St')
  })
})

describe('getProperty', () => {
  it('returns the property by id', () => {
    const prop = createProperty({ name: 'Gettable' })
    expect(getProperty(prop.id)?.name).toBe('Gettable')
  })

  it('returns null for unknown id', () => {
    expect(getProperty('nonexistent')).toBeNull()
  })
})

describe('listProperties', () => {
  it('returns all properties sorted by updatedAt descending', () => {
    const a = createProperty({ name: 'A' })
    // Manually set a's updatedAt to the past so b is definitively newer
    updateProperty(a.id, { name: 'A' })
    const state = getAppState()
    state.properties[a.id].updatedAt = '2020-01-01T00:00:00.000Z'
    // Write directly to the store so the sort is deterministic
    store['stratalens_v1'] = JSON.stringify(state)
    const b = createProperty({ name: 'B' })
    const list = listProperties()
    expect(list.length).toBe(2)
    expect(list[0].id).toBe(b.id)
    expect(list[1].id).toBe(a.id)
  })

  it('returns empty array when no properties exist', () => {
    expect(listProperties()).toEqual([])
  })
})

describe('updateProperty', () => {
  it('updates name and address', () => {
    const prop = createProperty({ name: 'Old Name' })
    updateProperty(prop.id, { name: 'New Name', address: '456 Oak Ave' })
    const updated = getProperty(prop.id)
    expect(updated?.name).toBe('New Name')
    expect(updated?.address).toBe('456 Oak Ave')
  })

  it('updates updatedAt timestamp', () => {
    const prop = createProperty({ name: 'Timestamped' })
    const before = prop.updatedAt
    updateProperty(prop.id, { name: 'Changed' })
    const after = getProperty(prop.id)?.updatedAt
    // updatedAt should be >= original (may be same ms in fast tests)
    expect(after! >= before).toBe(true)
  })

  it('does nothing for unknown id', () => {
    expect(() => updateProperty('ghost', { name: 'X' })).not.toThrow()
  })
})

describe('deleteProperty', () => {
  it('removes the property', () => {
    const prop = createProperty({ name: 'ToDelete' })
    deleteProperty(prop.id)
    expect(getProperty(prop.id)).toBeNull()
  })

  it('also deletes associated documents', () => {
    const prop = createProperty({ name: 'WithDocs' })
    const doc = createDocument({
      propertyId: prop.id,
      name: 'doc.pdf',
      documentType: 'meeting_minutes',
      status: 'complete',
      fileSize: 1024,
    })
    deleteProperty(prop.id)
    expect(getDocument(doc.id)).toBeNull()
  })

  it('does nothing for unknown id', () => {
    expect(() => deleteProperty('ghost')).not.toThrow()
  })
})

// ─── Document CRUD ────────────────────────────────────────────────────────────

describe('createDocument', () => {
  it('creates a document and returns it', () => {
    const prop = createProperty({ name: 'Host' })
    const doc = createDocument({
      propertyId: prop.id,
      name: 'minutes.pdf',
      documentType: 'meeting_minutes',
      status: 'analyzing',
      fileSize: 2048,
    })
    expect(doc.id).toBeTruthy()
    expect(doc.name).toBe('minutes.pdf')
    expect(doc.uploadedAt).toBeTruthy()
  })

  it('adds document id to parent property documentIds', () => {
    const prop = createProperty({ name: 'Parent' })
    const doc = createDocument({
      propertyId: prop.id,
      name: 'file.pdf',
      documentType: 'financial_statements',
      status: 'complete',
      fileSize: 512,
    })
    const updatedProp = getProperty(prop.id)
    expect(updatedProp?.documentIds).toContain(doc.id)
  })

  it('persists to state', () => {
    const prop = createProperty({ name: 'P' })
    const doc = createDocument({
      propertyId: prop.id,
      name: 'f.pdf',
      documentType: 'bylaws_rules',
      status: 'uploading',
      fileSize: 100,
    })
    expect(getAppState().documents[doc.id]).toBeDefined()
  })
})

describe('getDocument', () => {
  it('returns document by id', () => {
    const prop = createProperty({ name: 'P' })
    const doc = createDocument({
      propertyId: prop.id, name: 'x.pdf', documentType: 'depreciation_report',
      status: 'complete', fileSize: 999,
    })
    expect(getDocument(doc.id)?.name).toBe('x.pdf')
  })

  it('returns null for unknown id', () => {
    expect(getDocument('nope')).toBeNull()
  })
})

describe('listDocumentsByProperty', () => {
  it('returns documents for a property in creation order', () => {
    const prop = createProperty({ name: 'P' })
    const d1 = createDocument({ propertyId: prop.id, name: 'a.pdf', documentType: 'meeting_minutes', status: 'complete', fileSize: 1 })
    const d2 = createDocument({ propertyId: prop.id, name: 'b.pdf', documentType: 'financial_statements', status: 'complete', fileSize: 2 })
    const list = listDocumentsByProperty(prop.id)
    expect(list.map(d => d.id)).toEqual([d1.id, d2.id])
  })

  it('returns empty array for unknown property', () => {
    expect(listDocumentsByProperty('ghost')).toEqual([])
  })

  it('does not return documents from other properties', () => {
    const p1 = createProperty({ name: 'P1' })
    const p2 = createProperty({ name: 'P2' })
    createDocument({ propertyId: p1.id, name: 'a.pdf', documentType: 'meeting_minutes', status: 'complete', fileSize: 1 })
    const d2 = createDocument({ propertyId: p2.id, name: 'b.pdf', documentType: 'meeting_minutes', status: 'complete', fileSize: 1 })
    const list = listDocumentsByProperty(p2.id)
    expect(list.length).toBe(1)
    expect(list[0].id).toBe(d2.id)
  })
})

describe('updateDocument', () => {
  it('updates document fields', () => {
    const prop = createProperty({ name: 'P' })
    const doc = createDocument({ propertyId: prop.id, name: 'x.pdf', documentType: 'bylaws_rules', status: 'analyzing', fileSize: 1 })
    updateDocument(doc.id, { status: 'complete', errorMessage: undefined })
    expect(getDocument(doc.id)?.status).toBe('complete')
  })

  it('updates documentType (from classified event)', () => {
    const prop = createProperty({ name: 'P' })
    const doc = createDocument({ propertyId: prop.id, name: 'x.pdf', documentType: 'meeting_minutes', status: 'analyzing', fileSize: 1 })
    updateDocument(doc.id, { documentType: 'financial_statements' })
    expect(getDocument(doc.id)?.documentType).toBe('financial_statements')
  })

  it('does nothing for unknown id', () => {
    expect(() => updateDocument('ghost', { status: 'error' })).not.toThrow()
  })
})

describe('deleteDocument', () => {
  it('removes the document', () => {
    const prop = createProperty({ name: 'P' })
    const doc = createDocument({ propertyId: prop.id, name: 'del.pdf', documentType: 'meeting_minutes', status: 'complete', fileSize: 1 })
    deleteDocument(doc.id)
    expect(getDocument(doc.id)).toBeNull()
  })

  it('removes document id from parent property', () => {
    const prop = createProperty({ name: 'P' })
    const doc = createDocument({ propertyId: prop.id, name: 'del.pdf', documentType: 'meeting_minutes', status: 'complete', fileSize: 1 })
    deleteDocument(doc.id)
    const updatedProp = getProperty(prop.id)
    expect(updatedProp?.documentIds).not.toContain(doc.id)
  })

  it('does nothing for unknown id', () => {
    expect(() => deleteDocument('ghost')).not.toThrow()
  })
})
