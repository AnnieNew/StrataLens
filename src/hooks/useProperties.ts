'use client'

import { useState, useEffect, useCallback } from 'react'
import { Property } from '@/types'
import {
  listProperties,
  createProperty,
  updateProperty,
  deleteProperty,
  getAppState,
} from '@/lib/storage'

export function useProperties() {
  const [properties, setProperties] = useState<Property[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    setProperties(listProperties())
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    window.addEventListener('stratalens_update', refresh)
    return () => window.removeEventListener('stratalens_update', refresh)
  }, [refresh])

  const addProperty = useCallback(
    (data: Omit<Property, 'id' | 'createdAt' | 'updatedAt' | 'documentIds'>) => {
      const property = createProperty(data)
      refresh()
      return property
    },
    [refresh]
  )

  const editProperty = useCallback(
    (id: string, updates: Partial<Omit<Property, 'id' | 'createdAt'>>) => {
      updateProperty(id, updates)
      refresh()
    },
    [refresh]
  )

  const removeProperty = useCallback(
    (id: string) => {
      deleteProperty(id)
      refresh()
    },
    [refresh]
  )

  return { properties, loading, addProperty, editProperty, removeProperty, refresh }
}

export function useProperty(id: string) {
  const [property, setProperty] = useState<Property | null>(null)

  const refresh = useCallback(() => {
    const state = getAppState()
    setProperty(state.properties[id] ?? null)
  }, [id])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    window.addEventListener('stratalens_update', refresh)
    return () => window.removeEventListener('stratalens_update', refresh)
  }, [refresh])

  return { property, refresh }
}
