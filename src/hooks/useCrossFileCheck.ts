'use client'

import { useCallback, useEffect, useState } from 'react'
import { buildCompareRequest, getCheckKey, getCurrentCheck } from '@/lib/cross-file'
import { AnalyzedDocument, buildPropertyReport } from '@/lib/report'
import { updateProperty } from '@/lib/storage'
import { Property, StrataDocument } from '@/types'

// Each check costs money, so never run the same one twice at once (React also runs effects twice in development)
const running = new Map<string, Promise<void>>()

async function compare(propertyId: string, key: string, docs: AnalyzedDocument[]): Promise<void> {
  const response = await fetch('/api/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildCompareRequest(docs)),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || !Array.isArray(body?.issues)) {
    throw new Error(body?.message ?? 'Could not compare the files.')
  }
  updateProperty(propertyId, {
    crossFileCheck: { key, checkedAt: new Date().toISOString(), issues: body.issues },
  })
}

/**
 * Look for matters that come up in several of a property's documents. Runs once by itself when
 * there are two or more analyzed documents, and again only after they change.
 */
export function useCrossFileCheck(property: Property, documents: StrataDocument[]) {
  const { analyzedDocs } = buildPropertyReport(documents)
  const key = getCheckKey(analyzedDocs)
  const check = getCurrentCheck(property, analyzedDocs)
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null)

  const [startedKey, setStartedKey] = useState<string | null>(null)

  const enoughDocs = analyzedDocs.length >= 2
  const error = failure?.key === key ? failure.message : null
  // Wait for a batch to finish, or every finished file would start another check
  const waiting = documents.some((d) => ['uploading', 'parsing', 'analyzing'].includes(d.status))

  const run = useCallback(() => {
    let job = running.get(key)
    if (!job) {
      job = compare(property.id, key, analyzedDocs).finally(() => running.delete(key))
      running.set(key, job)
    }
    job.catch((err) =>
      setFailure({ key, message: err instanceof Error ? err.message : 'Could not compare the files.' })
    )
    // The key stands for the documents' content
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [property.id, key])

  const shouldRun = enoughDocs && !check && !waiting && !error
  useEffect(() => {
    if (shouldRun) run()
  }, [shouldRun, run])

  const startNow = () => {
    setFailure(null)
    setStartedKey(key)
    run()
  }

  // Not started: a batch is still running, and nobody asked to go ahead without it
  const paused = waiting && startedKey !== key
  return { enoughDocs, check, paused, error, startNow }
}
