'use client'

import { useState, useEffect, useCallback } from 'react'
import { StrataDocument } from '@/types'
import {
  listDocumentsByProperty,
  deleteDocument,
  getAppState,
} from '@/lib/storage'

export function useDocuments(propertyId: string) {
  const [documents, setDocuments] = useState<StrataDocument[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    setDocuments(listDocumentsByProperty(propertyId))
    setLoading(false)
  }, [propertyId])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    window.addEventListener('stratalens_update', refresh)
    return () => window.removeEventListener('stratalens_update', refresh)
  }, [refresh])

  const removeDocument = useCallback(
    (id: string) => {
      deleteDocument(id)
      refresh()
    },
    [refresh]
  )

  return { documents, loading, removeDocument, refresh }
}

export function useDocument(id: string) {
  const [document, setDocument] = useState<StrataDocument | null>(null)

  const refresh = useCallback(() => {
    const state = getAppState()
    setDocument(state.documents[id] ?? null)
  }, [id])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    window.addEventListener('stratalens_update', refresh)
    return () => window.removeEventListener('stratalens_update', refresh)
  }, [refresh])

  return { document, refresh }
}
