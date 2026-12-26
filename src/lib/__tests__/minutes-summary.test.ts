import { describe, it, expect } from 'vitest'
import { buildMinutesSummary } from '../minutes-summary'
import type { AnalyzedDocument } from '../report'
import type { AnalysisResult, RiskFlag } from '@/types'

function minutes(
  name: string,
  analysis: Partial<AnalysisResult>,
  documentType: AnalyzedDocument['documentType'] = 'meeting_minutes'
): AnalyzedDocument {
  return {
    id: name,
    propertyId: 'p1',
    name,
    documentType,
    status: 'complete',
    uploadedAt: '2026-12-02T18:00:00.000Z',
    fileSize: 1,
    analysis: {
      healthScore: 60,
      healthRating: 'moderate',
      executiveSummary: '',
      riskFlags: [],
      keyFindings: [],
      documentSpecific: {},
      recommendedActions: [],
      analyzedAt: '2026-12-02T18:30:00.000Z',
      ...analysis,
    },
  }
}

const roofLevy: RiskFlag = {
  severity: 'high',
  category: 'special_levy',
  title: 'Roof levy proposed',
  description: 'Council proposed a special levy of $450,000 for roof replacement.',
  sourcePage: 3,
}

describe('buildMinutesSummary', () => {
  it('returns null without minutes', () => {
    expect(buildMinutesSummary([minutes('b.pdf', { riskFlags: [roofLevy] }, 'bylaws_rules')])).toBeNull()
  })

  it('groups items from every minutes file by topic, most severe first', () => {
    const summary = buildMinutesSummary([
      minutes('jan.pdf', { riskFlags: [roofLevy], documentSpecific: { litigationMentions: ['CRT claim by unit 302'] } }),
      minutes('feb.pdf', { riskFlags: [{ ...roofLevy, severity: 'critical', title: 'Roof levy approved' }] }),
      minutes('bylaws.pdf', { keyFindings: ['Pets allowed'] }, 'bylaws_rules'),
    ])!
    expect(summary.docCount).toBe(2)
    expect(summary.topics.map((t) => t.title)).toEqual(['Special levies', 'Legal disputes'])
    expect(summary.topics[0].items.map((i) => [i.docName, i.severity, i.page])).toEqual([
      ['feb.pdf', 'critical', 3],
      ['jan.pdf', 'high', 3],
    ])
    expect(summary.topics[1].items).toEqual([{ docName: 'jan.pdf', text: 'CRT claim by unit 302' }])
  })

  it('drops repeats of a risk but keeps text that adds a number or another subject', () => {
    const summary = buildMinutesSummary([
      minutes('jan.pdf', {
        riskFlags: [roofLevy],
        keyFindings: ['Quorum was met'],
        documentSpecific: {
          upcomingLevies: [
            'Special levy of $450,000 proposed for roof replacement',
            'Special levy of $90,000 proposed for roof replacement',
          ],
          deferredItems: [{ item: 'Elevator modernization', estimatedCost: '$120,000' }],
        },
      }),
    ])!
    expect(summary.topics.map((t) => [t.title, t.items.map((i) => i.text)])).toEqual([
      ['Special levies', [roofLevy.description, 'Special levy of $90,000 proposed for roof replacement']],
      ['Repairs and maintenance', ['Elevator modernization ($120,000)']],
      ['Other points', ['Quorum was met']],
    ])
  })

  it('keeps the same item when two files mention it', () => {
    const deferred = { documentSpecific: { deferredItems: [{ item: 'Parkade leak', estimatedCost: null }] } }
    const summary = buildMinutesSummary([minutes('jan.pdf', deferred), minutes('feb.pdf', deferred)])!
    expect(summary.topics[0].items).toHaveLength(2)
  })
})
