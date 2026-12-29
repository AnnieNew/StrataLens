import { z } from 'zod'
import { RiskFlagSchema } from '@/lib/analysis-schema'
import { getDocumentFacts } from '@/lib/document-facts'
import { CrossFileCheck, CrossFileIssue, DOCUMENT_TYPE_LABELS, Property } from '@/types'
import type { AnalyzedDocument } from '@/lib/report'

export const STATUS_LABELS: Record<CrossFileIssue['status'], string> = {
  ongoing: 'Still open',
  recurring: 'Keeps coming back',
  resolved: 'Resolved',
  unclear: 'Unclear',
}

/** What the browser sends to /api/compare: short notes from each analysis, never the PDFs */
export const CompareRequestSchema = z.object({
  documents: z
    .array(
      z.object({
        name: z.string(),
        type: z.string(),
        date: z.string().optional(),
        notes: z.array(z.object({ id: z.string(), text: z.string(), page: z.number().optional() })),
      })
    )
    .min(2),
})
export type CompareRequest = z.infer<typeof CompareRequestSchema>

/** What Claude returns. It points to notes by id, so that files and pages can't be made up. */
export const CompareReplySchema = z.object({
  issues: z.array(
    z.object({
      title: z.string(),
      category: RiskFlagSchema.shape.category,
      severity: RiskFlagSchema.shape.severity,
      status: z.enum(['ongoing', 'recurring', 'resolved', 'unclear']),
      noteIds: z.array(z.string()),
      summary: z.string(),
      recommendation: z.string(),
    })
  ),
})
export type CompareReply = z.infer<typeof CompareReplySchema>

/** Changes whenever a document is added, removed or analyzed again. */
export function getCheckKey(docs: AnalyzedDocument[]): string {
  return docs
    .map((doc) => `${doc.id}@${doc.analysis.analyzedAt}`)
    .sort()
    .join('|')
}

/** The property's saved check, or null if its documents have changed since. */
export function getCurrentCheck(property: Property, docs: AnalyzedDocument[]): CrossFileCheck | null {
  const check = property.crossFileCheck
  return check && check.key === getCheckKey(docs) ? check : null
}

// The lists that describe matters which can come up again elsewhere
const NOTE_LISTS: [key: string, label: string][] = [
  ['deferredItems', 'Deferred maintenance'],
  ['litigationMentions', 'Legal matter'],
  ['upcomingLevies', 'Special levy'],
  ['specialLevies', 'Special levy'],
  ['criticalComponents', 'Component in poor condition'],
  ['majorExpensesNext5Years', 'Expected expense'],
  ['majorExpensesNext10Years', 'Expected expense'],
]

function describeEntry(entry: unknown): string {
  if (typeof entry !== 'object' || entry === null) return String(entry ?? '')
  const { item, description, year, status, estimatedCost, amount } = entry as Record<string, unknown>
  const cost = estimatedCost ?? amount
  return [item ?? description, year, status, typeof cost === 'number' ? `$${cost}` : cost]
    .filter(Boolean)
    .join(', ')
}

/** Condense each analysis into numbered notes, oldest document first and undated ones last. */
export function buildCompareRequest(docs: AnalyzedDocument[]): CompareRequest {
  const dated = docs.map((doc) => ({
    doc,
    facts: getDocumentFacts(doc.analysis.documentSpecific),
  }))
  dated.sort((a, b) =>
    (a.facts?.documentDate ?? '9999').localeCompare(b.facts?.documentDate ?? '9999')
  )
  return {
    documents: dated.map(({ doc, facts }, docIndex) => {
      const { riskFlags, keyFindings, documentSpecific } = doc.analysis
      const notes: { text: string; page?: number }[] = [
        ...riskFlags.map((f) => ({
          text: `${f.title}: ${f.description}`,
          page: f.sourcePage ?? undefined,
        })),
        ...NOTE_LISTS.flatMap(([key, label]) => {
          const list = documentSpecific[key]
          return (Array.isArray(list) ? list : []).map((entry) => ({
            text: `${label}: ${describeEntry(entry)}`,
          }))
        }),
        ...(facts?.insurance ?? []).map((i) => ({
          text: `Insurance: ${[i.item, i.amount].filter(Boolean).join(', ')}`,
          page: i.page,
        })),
        ...(facts?.parkingStorage ?? []).map((p) => ({
          text: `Parking or storage: ${p.item}`,
          page: p.page,
        })),
        ...keyFindings.map((text) => ({ text })),
      ]
      return {
        name: doc.name,
        type: DOCUMENT_TYPE_LABELS[doc.documentType],
        date: facts?.documentDate,
        notes: notes.map((note, i) => ({ id: `${docIndex + 1}.${i + 1}`, ...note })),
      }
    }),
  }
}

/** Look up the notes Claude pointed to. Drops matters that don't span two documents after all. */
export function resolveIssues(request: CompareRequest, reply: CompareReply): CrossFileIssue[] {
  const notes = new Map(
    request.documents.flatMap((doc, docIndex) =>
      doc.notes.map((note, noteIndex) => [note.id, { doc, note, order: docIndex * 1e6 + noteIndex }])
    )
  )
  return reply.issues.flatMap(({ noteIds, ...issue }) => {
    const found = Array.from(new Set(noteIds))
      .flatMap((id) => notes.get(id) ?? [])
      .sort((a, b) => a.order - b.order)
    if (new Set(found.map(({ doc }) => doc)).size < 2) return []
    return {
      ...issue,
      mentions: found.map(({ doc, note }) => ({
        docName: doc.name,
        docDate: doc.date,
        page: note.page,
        text: note.text,
      })),
    }
  })
}

/** The notes as the text Claude reads */
export function formatNotes(request: CompareRequest): string {
  return request.documents
    .map((doc) => {
      const notes = doc.notes.map((n) => `[${n.id}] ${n.text}`).join('\n')
      return `<document>\n${doc.name} (${doc.type}, ${doc.date ?? 'date unknown'})\n${notes}\n</document>`
    })
    .join('\n')
}
