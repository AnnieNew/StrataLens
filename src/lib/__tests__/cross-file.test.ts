import { describe, it, expect } from 'vitest'
import { buildCompareRequest, formatNotes, getCheckKey, getCurrentCheck, resolveIssues } from '../cross-file'
import { analyzedDoc } from './documents'
import type { Property, RiskFlag } from '@/types'

const leak = (description: string, sourcePage: number): RiskFlag => ({
  severity: 'high',
  category: 'deferred_maintenance',
  title: 'Parkade leak',
  description,
  sourcePage,
})
const dated = (documentDate: string | null) => ({
  documentDate,
  insuranceDetails: [],
  parkingStorage: [],
  reportMentions: [],
})

const october = analyzedDoc('oct.pdf', 'meeting_minutes', {
  riskFlags: [leak('Leak is back.', 5)],
  documentSpecific: dated('2026-10-02'),
})
const march = analyzedDoc('mar.pdf', 'meeting_minutes', {
  riskFlags: [leak('Leak patched.', 2)],
  keyFindings: ['Quorum was met'],
  documentSpecific: { ...dated('2026-03'), deferredItems: [{ item: 'Roof', estimatedCost: '$90,000' }] },
})
const undated = analyzedDoc('budget.pdf', 'financial_statements', {
  documentSpecific: { specialLevies: [{ description: 'Parkade', amount: 50000, status: 'approved' }] },
})

const issue = {
  title: 'Parkade leak',
  category: 'deferred_maintenance' as const,
  severity: 'high' as const,
  status: 'recurring' as const,
  summary: 's',
  recommendation: 'r',
}

describe('buildCompareRequest', () => {
  it('numbers the notes of each document, oldest first and undated last', () => {
    const request = buildCompareRequest([undated, october, march])
    expect(request.documents.map((d) => [d.name, d.notes.map((n) => `${n.id} ${n.text}`)])).toEqual([
      ['mar.pdf', ['1.1 Parkade leak: Leak patched.', '1.2 Deferred maintenance: Roof, $90,000', '1.3 Quorum was met']],
      ['oct.pdf', ['2.1 Parkade leak: Leak is back.']],
      ['budget.pdf', ['3.1 Special levy: Parkade, approved, $50000']],
    ])
    expect(formatNotes(request)).toContain('budget.pdf (Financial Statements, date unknown)\n[3.1]')
  })
})

describe('resolveIssues', () => {
  const request = buildCompareRequest([october, march, undated])

  it('takes the file, date and page from the notes', () => {
    const [resolved] = resolveIssues(request, { issues: [{ ...issue, noteIds: ['2.1', '1.1', '2.1', '9.9'] }] })
    expect(resolved).toEqual({
      ...issue,
      mentions: [
        { docName: 'mar.pdf', docDate: '2026-03', page: 2, text: 'Parkade leak: Leak patched.' },
        { docName: 'oct.pdf', docDate: '2026-10-02', page: 5, text: 'Parkade leak: Leak is back.' },
      ],
    })
  })

  it('drops an issue whose notes are all from one document', () => {
    expect(resolveIssues(request, { issues: [{ ...issue, noteIds: ['1.1', '1.2', '7.1'] }] })).toEqual([])
  })
})

describe('getCurrentCheck', () => {
  const check = { key: getCheckKey([october, march]), checkedAt: '', issues: [] }
  const property = { id: 'p1', crossFileCheck: check } as unknown as Property

  it('is current for the same analyses in any order, and not after they change', () => {
    expect(getCurrentCheck(property, [march, october])).toBe(check)
    expect(getCurrentCheck(property, [march, october, undated])).toBeNull()
    const again = { ...march, analysis: { ...march.analysis, analyzedAt: '2026-12-03T00:00:00.000Z' } }
    expect(getCurrentCheck(property, [again, october])).toBeNull()
  })
})
