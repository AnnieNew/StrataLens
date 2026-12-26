'use client'

import { useState, useCallback } from 'react'
import { updateDocument } from '@/lib/storage'
import { AnalysisResultSchema } from '@/lib/analysis-schema'
import { DocumentType, DOCUMENT_TYPE_LABELS } from '@/types'

type StreamEvent =
  | { type: 'progress'; message: string }
  | { type: 'classified'; documentType: DocumentType; confidence: string }
  | { type: 'complete'; result: unknown }
  | { type: 'error'; message: string }

export type AnalysisProgressMessage = string

const ANALYSIS_TIMEOUT_MS = 175_000 // just under the API route's 3-minute limit

export function useAnalysis() {
  const [analyzing, setAnalyzing] = useState(false)
  const [progress, setProgress] = useState<string>('')
  const [error, setError] = useState<string | null>(null)

  const analyze = useCallback(
    async (
      documentId: string,
      file: File,
      propertyName: string
    ): Promise<boolean> => {
      setAnalyzing(true)
      setProgress('Preparing document...')
      setError(null)

      const abortController = new AbortController()
      const timeoutId = setTimeout(() => abortController.abort(), ANALYSIS_TIMEOUT_MS)

      try {
        const formData = new FormData()
        formData.append('file', file)
        formData.append('documentId', documentId)
        formData.append('propertyName', propertyName)

        updateDocument(documentId, { status: 'analyzing' })

        const response = await fetch('/api/analyze', {
          method: 'POST',
          body: formData,
          signal: abortController.signal,
        })

        if (!response.ok) {
          const errText = await response.text()
          throw new Error(errText || 'Analysis request failed')
        }

        if (!response.body) throw new Error('No response body')

        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() ?? ''

          for (const line of lines) {
            const trimmed = line.trim()
            if (!trimmed) continue

            // Parse JSON — skip lines that aren't valid JSON
            let event: StreamEvent
            try {
              event = JSON.parse(trimmed) as StreamEvent
            } catch {
              continue
            }

            // Handle events — errors thrown here propagate to the outer catch
            if (event.type === 'progress') {
              setProgress(event.message)
            } else if (event.type === 'classified') {
              updateDocument(documentId, { documentType: event.documentType })
              setProgress(`Detected: ${DOCUMENT_TYPE_LABELS[event.documentType]}`)
            } else if (event.type === 'complete') {
              const parsed = AnalysisResultSchema.safeParse(event.result)
              if (parsed.success) {
                updateDocument(documentId, {
                  status: 'complete',
                  analysis: parsed.data,
                  analyzedAt: new Date().toISOString(),
                })
              } else {
                throw new Error('AI returned an unexpected response format. Please try again.')
              }
            } else if (event.type === 'error') {
              throw new Error(event.message)
            }
          }
        }

        setAnalyzing(false)
        setProgress('')
        return true
      } catch (err) {
        const message =
          err instanceof Error && err.name === 'AbortError'
            ? 'Analysis timed out after 3 minutes. Please try again.'
            : err instanceof Error
            ? err.message
            : 'Analysis failed'
        setError(message)
        updateDocument(documentId, { status: 'error', errorMessage: message })
        setAnalyzing(false)
        setProgress('')
        return false
      } finally {
        clearTimeout(timeoutId)
      }
    },
    []
  )

  return { analyze, analyzing, progress, error }
}
