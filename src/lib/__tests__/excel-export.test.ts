import { describe, it, expect } from 'vitest'
import writeExcelFile, { Cell, CellObject } from 'write-excel-file/node'
import { buildReportSheets, getExportFileName, ReportSheet } from '../excel-export'
import { getCheckKey } from '../cross-file'
import type { AnalyzedDocument } from '../report'
import { AnalysisResult, Property, StrataDocument } from '@/types'

const property: Property = {
  id: 'p1',
  name: '123 Main St',
  address: 'Vancouver, BC',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  documentIds: [],
}

function analysis(overrides: Partial<AnalysisResult> = {}): AnalysisResult {
  return {
    healthScore: 60,
    healthRating: 'moderate',
    executiveSummary: 'Fine overall.',
    riskFlags: [],
    keyFindings: [],
    documentSpecific: {},
    recommendedActions: [],
    analyzedAt: '2026-12-02T18:30:00.000Z',
    ...overrides,
  }
}

function doc(overrides: Partial<StrataDocument> = {}): StrataDocument {
  return {
    id: 'd1',
    propertyId: 'p1',
    name: 'minutes.pdf',
    documentType: 'meeting_minutes',
    status: 'complete',
    uploadedAt: '2026-12-02T18:00:00.000Z',
    fileSize: 1024 * 1024,
    analysis: analysis(),
    ...overrides,
  }
}

const valueOf = (cell: Cell) =>
  cell && typeof cell === 'object' && !(cell instanceof Date) ? (cell as CellObject).value : cell

function values(sheets: ReportSheet[], name: string) {
  return sheets.find((s) => s.sheet === name)!.data.map((row) => row.map(valueOf))
}

describe('buildReportSheets', () => {
  it('lists every file, including ones that failed', () => {
    const rows = values(
      buildReportSheets(property, [
        doc({ analysis: analysis({ omittedPages: [4, 5, 6, 9] }) }),
        doc({ name: 'broken.pdf', status: 'error', analysis: undefined, errorMessage: 'Timed out' }),
      ]),
      'Files'
    )
    expect(rows).toHaveLength(3)
    expect(rows[1].slice(0, 3)).toEqual(['minutes.pdf', 'Analyzed', 'Meeting Minutes'])
    expect(rows[1][9]).toBe('4-6, 9')
    expect(rows[2].slice(0, 3)).toEqual(['broken.pdf', 'Failed', null])
    expect(rows[2].at(-1)).toBe('Timed out')
  })

  it('averages only analyzed files', () => {
    const rows = values(
      buildReportSheets(property, [
        doc({ analysis: analysis({ healthScore: 40 }) }),
        doc({ analysis: analysis({ healthScore: 81 }) }),
        doc({ status: 'error', analysis: undefined }),
      ]),
      'Report'
    )
    expect(rows).toContainEqual(['Files analyzed', '2 of 3'])
    expect(rows).toContainEqual(['Overall health score (0-100)', 61])
    expect(rows).toContainEqual(['Overall rating', 'Moderate'])
  })

  it('exports every risk, most severe first, with file, page and quote', () => {
    const low = Array.from({ length: 25 }, () => ({
      severity: 'low' as const,
      category: 'other' as const,
      title: 'Minor',
      description: 'd',
    }))
    const rows = values(
      buildReportSheets(property, [
        doc({ name: 'a.pdf', analysis: analysis({ riskFlags: low }) }),
        doc({
          name: 'b.pdf',
          analysis: analysis({
            riskFlags: [
              {
                severity: 'critical',
                category: 'special_levy',
                title: 'Levy',
                description: 'Roof levy',
                recommendation: 'Ask',
                sourceText: 'a levy of $1M',
                sourcePage: 7,
              },
            ],
          }),
        }),
      ]),
      'Risks'
    )
    expect(rows).toHaveLength(27)
    expect(rows[1]).toEqual([
      'Critical', 'Special Levy', 'Levy', 'Roof levy', 'Ask', 'b.pdf', 7, 'a levy of $1M',
    ])
  })

  it('puts the whole report on the first sheet, for people who never see the other tabs', () => {
    const documents = [
      doc({
        analysis: analysis({
          riskFlags: [
            {
              severity: 'high',
              category: 'litigation',
              title: 'Lawsuit',
              description: 'An owner is suing.',
              recommendation: 'Ask a lawyer.',
              sourceText: 'a claim was filed',
              sourcePage: 3,
            },
          ],
          keyFindings: ['Quorum was met.'],
          recommendedActions: ['Read the claim.'],
          documentSpecific: { deferredItems: [{ item: 'Pipes', estimatedCost: null }] },
        }),
      }),
      doc({ name: 'broken.pdf', status: 'error', analysis: undefined, errorMessage: 'Timed out' }),
    ]
    const sheets = buildReportSheets(property, documents)
    expect(sheets).toHaveLength(5)
    const rows = values([sheets[0]], 'Report')
    expect(rows).toContainEqual([
      'Lawsuit', 'minutes.pdf', 'High', 3,
      'An owner is suing.\nRecommendation: Ask a lawyer.\nQuote: "a claim was filed" (page 3)',
    ])
    expect(rows).toContainEqual(['Meeting Minutes', 'minutes.pdf', null, null, 'Quorum was met.'])
    expect(rows).toContainEqual(['Meeting Minutes', 'minutes.pdf', null, null, 'Read the claim.'])
    expect(rows).toContainEqual(['Deferred maintenance', 'minutes.pdf', null, null, 'Pipes'])
    expect(rows).toContainEqual(['broken.pdf', null, null, 'Failed', 'Timed out'])
  })

  it('puts what the minutes mention above the other tables, and only when there are minutes', () => {
    const flagged = analysis({
      riskFlags: [
        {
          severity: 'high',
          category: 'deferred_maintenance',
          title: 'Parkade leak',
          description: 'Repair postponed.',
          sourcePage: 4,
        },
      ],
    })
    const rows = values(buildReportSheets(property, [doc({ analysis: flagged })]), 'Report')
    const row = (first: string) => rows.findIndex((r) => r[0] === first)
    expect(rows[row('From the meeting minutes') + 2]).toEqual([
      'Repairs and maintenance', 'minutes.pdf', 'High', 4, 'Parkade leak\nRepair postponed.',
    ])
    expect(row('From the meeting minutes')).toBeLessThan(row('Files'))

    const other = doc({ documentType: 'bylaws_rules', analysis: flagged })
    const without = values(buildReportSheets(property, [other]), 'Report')
    expect(without.some((r) => r[0] === 'From the meeting minutes')).toBe(false)
  })

  it('adds the cross-file check only while it matches the documents', () => {
    const docs = [doc({ id: 'a', name: 'jan.pdf' }), doc({ id: 'b', name: 'feb.pdf' })]
    const checked: Property = {
      ...property,
      crossFileCheck: {
        key: getCheckKey(docs as AnalyzedDocument[]),
        checkedAt: '2026-12-03T00:00:00.000Z',
        issues: [
          {
            title: 'Parkade leak',
            category: 'deferred_maintenance',
            severity: 'high',
            status: 'recurring',
            summary: 'Patched twice.',
            recommendation: 'Ask for the engineer report.',
            mentions: [
              { docName: 'jan.pdf', page: 2, text: 'Leak patched' },
              { docName: 'feb.pdf', text: 'Leak is back' },
            ],
          },
        ],
      },
    }
    const rows = values(buildReportSheets(checked, docs), 'Report')
    const start = rows.findIndex((r) => r[0] === 'Seen in more than one document')
    expect(rows.slice(start + 2, start + 5)).toEqual([
      ['Parkade leak', 'Keeps coming back', 'High', null, 'Patched twice.\nRecommendation: Ask for the engineer report.'],
      [null, 'jan.pdf', null, 2, 'Leak patched'],
      [null, 'feb.pdf', null, null, 'Leak is back'],
    ])
    const stale = values(buildReportSheets(checked, docs.slice(0, 1)), 'Report')
    expect(stale.some((r) => r[0] === 'Seen in more than one document')).toBe(false)
  })

  it('writes amounts as numbers and says when a value is missing', () => {
    const rows = values(
      buildReportSheets(property, [
        doc({
          name: 'dep.pdf',
          documentType: 'depreciation_report',
          analysis: analysis({
            documentSpecific: {
              fullyFundedAmount: 2_000_000,
              currentCrfBalance: null,
              fundingStatus: 'critically_underfunded',
              majorExpensesNext5Years: [{ item: 'Roof', year: 2028, estimatedCost: 450000 }],
            },
          }),
        }),
        doc({
          analysis: analysis({
            documentSpecific: { deferredItems: [{ item: 'Pipes', estimatedCost: '$5,000-$8,000' }] },
          }),
        }),
      ]),
      'Document details'
    ).map((row) => row.slice(2))
    expect(rows).toContainEqual(['Fully funded amount', null, null, 2_000_000])
    expect(rows).toContainEqual(['Current CRF balance', 'Not stated', null, null])
    expect(rows).toContainEqual(['Funding status', 'Critically underfunded', null, null])
    expect(rows).toContainEqual(['Major expense, next 5 years', 'Roof', 2028, 450000])
    expect(rows).toContainEqual(['Deferred maintenance', 'Pipes', null, '$5,000-$8,000'])
  })

  it('removes characters Excel cannot open and caps very long text', () => {
    const rows = values(
      buildReportSheets(property, [
        doc({ analysis: analysis({ keyFindings: ['bad\u0000\u000Btext', 'x'.repeat(40_000)] }) }),
      ]),
      'Findings and actions'
    )
    expect(rows[1][2]).toBe('badtext')
    expect(rows[2][2]).toHaveLength(32_767)
  })

  it('produces a file that can be written, even with nothing found', async () => {
    const buffer = await writeExcelFile(buildReportSheets(property, [doc()])).toBuffer()
    expect(buffer.subarray(0, 2).toString()).toBe('PK')
  })
})

describe('getExportFileName', () => {
  it('replaces characters that file systems reject', () => {
    expect(getExportFileName('Unit 4/5: "Main"', new Date(2026, 0, 5))).toBe(
      'StrataLens - Unit 4-5- -Main- - 2026-01-05.xlsx'
    )
  })
})
