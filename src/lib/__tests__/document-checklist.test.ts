import { describe, it, expect } from 'vitest'
import { buildDocumentChecklist, countOlderAnalyses } from '../document-checklist'
import { analyzedDoc } from './documents'

const today = new Date(2026, 11, 26)
const facts = (overrides: Record<string, unknown> = {}) => ({
  documentSpecific: {
    documentDate: null,
    insuranceDetails: [],
    parkingStorage: [],
    reportMentions: [],
    ...overrides,
  },
})
const titles = (...docs: Parameters<typeof buildDocumentChecklist>[0]) =>
  buildDocumentChecklist(docs, today).map((i) => `${i.title}: ${i.status}`)

describe('buildDocumentChecklist', () => {
  it('has nothing to say about a complete, recent set', () => {
    expect(
      titles(
        analyzedDoc('minutes.pdf', 'meeting_minutes', facts({
          documentDate: '2026-10-02',
          insuranceDetails: [{ item: 'Water damage deductible', amount: '$250,000', page: 1 }],
        })),
        analyzedDoc('budget.pdf', 'financial_statements', facts()),
        analyzedDoc('bylaws.pdf', 'bylaws_rules', facts({ parkingStorage: [{ item: 'Stalls are leased', page: 9 }] })),
        analyzedDoc('dep.pdf', 'depreciation_report', facts({ reportYear: '2023' })),
        analyzedDoc('epr.pdf', 'depreciation_report', facts({
          reportMentions: [{ report: 'electrical_planning_report', status: 'this_document', date: '2026', page: 1 }],
        }))
      )
    ).toEqual([])
  })

  it('lists what is missing and quotes what other files say about it', () => {
    const items = buildDocumentChecklist(
      [
        analyzedDoc('minutes.pdf', 'meeting_minutes', facts({
          documentDate: '2026-10',
          insuranceDetails: [{ item: 'Water damage deductible', amount: null, page: 1 }],
          reportMentions: [{ report: 'depreciation_report', status: 'postponed', date: null, page: 4 }],
        })),
      ],
      today
    )
    expect(items.map((i) => i.title)).toEqual([
      'Depreciation report',
      'Electrical planning report',
      'Financial statements or budget',
      'Bylaws and rules',
      'Insurance deductibles',
      'Parking and storage rights',
    ])
    expect(items[0].detail).toContain('Postponed (minutes.pdf, page 4)')
  })

  it('does not take an electrical planning report for a depreciation report', () => {
    const epr = analyzedDoc('epr.pdf', 'depreciation_report', facts({
      reportMentions: [{ report: 'electrical_planning_report', status: 'this_document', date: '2026', page: 1 }],
    }))
    expect(titles(epr)).toContain('Depreciation report: missing')
    expect(titles(epr)).not.toContain('Electrical planning report: missing')
  })

  it.each([
    ['2021-12-25', true],
    ['2021-12-27', false],
    ['2021', false], // may be from December 31
    ['2020', true],
    ['2020-2021', false],
    ['unknown', false],
  ])('judges the age of a depreciation report from %s', (reportYear, outdated) => {
    // Also covers analyses from before reports were tracked
    const report = analyzedDoc('dep.pdf', 'depreciation_report', { documentSpecific: { reportYear } })
    expect(titles(report).includes('Depreciation report: outdated')).toBe(outdated)
    expect(titles(report)).not.toContain('Depreciation report: missing')
  })

  it('calls minutes outdated only when every file has a date', () => {
    const old = analyzedDoc('old.pdf', 'meeting_minutes', facts({ documentDate: '2024-03-01' }))
    const undated = analyzedDoc('undated.pdf', 'meeting_minutes')
    expect(titles(old)).toContain('Meeting minutes: outdated')
    expect(titles(old, undated)).not.toContain('Meeting minutes: outdated')
    expect(countOlderAnalyses([old, undated])).toBe(1)
  })
})
