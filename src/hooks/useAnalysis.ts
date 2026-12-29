'use client'

import { useEffect, useState } from 'react'
import { createDocument, updateDocument } from '@/lib/storage'
import { AnalysisResultSchema } from '@/lib/analysis-schema'
import { UploadFile, getDocumentName } from '@/lib/upload-files'
import { DocumentType, DOCUMENT_TYPE_LABELS } from '@/types'

type StreamEvent =
  | { type: 'progress'; message: string }
  | { type: 'classified'; documentType: DocumentType; confidence: string }
  | { type: 'complete'; result: unknown }
  | { type: 'error'; message: string }

const ANALYSIS_TIMEOUT_MS = 175_000 // just under the API route's 3-minute limit
// A folder can hold dozens of files, so work on a few at once. More would run into API rate limits.
const CONCURRENT_ANALYSES = 3

export interface AnalysisItem {
  upload: UploadFile
  status: 'waiting' | 'analyzing' | 'complete' | 'error'
  /** The current step while analyzing, or what went wrong */
  message?: string
  /** Set once started. A retry reuses the document instead of adding a second one. */
  documentId?: string
}

/** Analyze a batch of files for one property, tracking each file on its own. */
export function useAnalysis(propertyId: string, propertyName: string) {
  const [items, setItems] = useState<AnalysisItem[]>([])
  const [analyzing, setAnalyzing] = useState(false)

  // Files that haven't started live only in this tab, so closing it would lose them
  useEffect(() => {
    if (!analyzing) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [analyzing])

  /** Analyze every item that isn't complete yet. Returns how many of them failed. */
  const run = async (batch: AnalysisItem[]): Promise<number> => {
    const current = batch.map((item): AnalysisItem =>
      item.status === 'complete' ? item : { ...item, status: 'waiting', message: undefined }
    )
    const update = (index: number, changes: Partial<AnalysisItem>) => {
      current[index] = { ...current[index], ...changes }
      setItems([...current])
    }
    const queue = Array.from(current.keys()).filter((i) => current[i].status === 'waiting')
    const uploads = batch.map((item) => item.upload)
    let failed = 0

    const work = async () => {
      for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
        const index = i
        const { upload } = current[index]
        const documentId =
          current[index].documentId ??
          createDocument({
            propertyId,
            name: getDocumentName(upload, uploads),
            documentType: 'meeting_minutes', // placeholder — overwritten by 'classified' event
            status: 'uploading',
            fileSize: upload.file.size,
          }).id
        update(index, { status: 'analyzing', message: 'Preparing document...', documentId })

        const error = await analyzeDocument(documentId, upload.file, propertyName, (message) =>
          update(index, { message })
        )
        if (error) failed++
        update(index, error ? { status: 'error', message: error } : { status: 'complete', message: undefined })
      }
    }

    setItems([...current])
    setAnalyzing(true)
    try {
      await Promise.all(Array.from({ length: CONCURRENT_ANALYSES }, work))
    } finally {
      setAnalyzing(false)
    }
    return failed
  }

  return {
    items,
    analyzing,
    start: (uploads: UploadFile[]) => run(uploads.map((upload) => ({ upload, status: 'waiting' }))),
    retryFailed: () => run(items),
    reset: () => setItems([]),
  }
}

/** Analyze one document and save the outcome to it. Returns the error message, or null on success. */
async function analyzeDocument(
  documentId: string,
  file: File,
  propertyName: string,
  onProgress: (message: string) => void
): Promise<string | null> {
  const abortController = new AbortController()
  const timeoutId = setTimeout(() => abortController.abort(), ANALYSIS_TIMEOUT_MS)

  try {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('documentId', documentId)
    formData.append('propertyName', propertyName)

    updateDocument(documentId, { status: 'analyzing', errorMessage: undefined })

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
    let complete = false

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
          onProgress(event.message)
        } else if (event.type === 'classified') {
          updateDocument(documentId, { documentType: event.documentType })
          onProgress(`Detected: ${DOCUMENT_TYPE_LABELS[event.documentType]}`)
        } else if (event.type === 'complete') {
          const parsed = AnalysisResultSchema.safeParse(event.result)
          if (parsed.success) {
            complete = true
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

    if (!complete) throw new Error('The analysis stopped before it finished. Please try again.')
    return null
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Analysis timed out after 3 minutes. Please try again.'
        : err instanceof Error
        ? err.message
        : 'Analysis failed'
    updateDocument(documentId, { status: 'error', errorMessage: message })
    return message
  } finally {
    clearTimeout(timeoutId)
  }
}
