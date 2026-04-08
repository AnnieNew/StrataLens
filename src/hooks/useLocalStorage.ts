'use client'

import { useState, useEffect, useCallback } from 'react'

export function useLocalStorage<T>(
  key: string,
  initialValue: T
): [T, (value: T | ((prev: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(initialValue)

  useEffect(() => {
    try {
      const item = window.localStorage.getItem(key)
      if (item) {
        setStoredValue(JSON.parse(item))
      }
    } catch (error) {
      console.error('Error reading localStorage:', error)
    }
  }, [key])

  // Listen for updates from other components
  useEffect(() => {
    const handleUpdate = () => {
      try {
        const item = window.localStorage.getItem(key)
        if (item) {
          setStoredValue(JSON.parse(item))
        }
      } catch (error) {
        console.error('Error reading localStorage:', error)
      }
    }

    window.addEventListener('stratalens_update', handleUpdate)
    return () => window.removeEventListener('stratalens_update', handleUpdate)
  }, [key])

  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      try {
        const valueToStore = value instanceof Function ? value(storedValue) : value
        setStoredValue(valueToStore)
        window.localStorage.setItem(key, JSON.stringify(valueToStore))
        window.dispatchEvent(new Event('stratalens_update'))
      } catch (error) {
        console.error('Error writing localStorage:', error)
      }
    },
    [key, storedValue]
  )

  return [storedValue, setValue]
}
