import { describe, it, expect } from 'vitest'
import { buildPropertyReport } from '../report'
import { getKeyNumbers } from '../key-numbers'
import { analyzedDoc } from './documents'
import type { AnalysisResult, RiskFlag } from '@/types'

const risk = (title: string, severity: RiskFlag['severity']): RiskFlag => ({
  title,
  severity,
  category: 'other',
  description: 'd',
})

describe('buildPropertyReport', () => {
  it('shows each risk once: from minutes in the minutes section, the rest in otherRisks', () => {
    const { risks, otherRisks, minutes } = buildPropertyReport([
      analyzedDoc('bylaws.pdf', 'bylaws_rules', { riskFlags: [risk('Pets', 'low'), risk('Fines', 'high')] }),
      analyzedDoc('minutes.pdf', 'meeting_minutes', { riskFlags: [risk('Leak', 'critical')] }),
    ])
    expect(risks.map((r) => r.title)).toEqual(['Leak', 'Fines', 'Pets'])
    expect(otherRisks.map((r) => r.title)).toEqual(['Fines', 'Pets'])
    expect(minutes!.topics.flatMap((t) => t.items.map((i) => i.title))).toEqual(['Leak'])
  })

  it('opens analyses saved with key findings and advice, without showing them', () => {
    const old = {
      riskFlags: [{ ...risk('Leak', 'high'), recommendation: 'Hire an engineer' }],
      keyFindings: ['Quorum was met'],
      recommendedActions: ['Call the manager'],
    } as unknown as Partial<AnalysisResult>
    const { minutes } = buildPropertyReport([analyzedDoc('minutes.pdf', 'meeting_minutes', old)])
    expect(JSON.stringify(minutes)).not.toMatch(/Hire an engineer|Quorum was met|Call the manager/)
  })
})

describe('getKeyNumbers', () => {
  const numbers = (...args: Parameters<typeof analyzedDoc>) =>
    getKeyNumbers(analyzedDoc(...args)).map(({ label, value }) => `${label}: ${value}`)

  it('totals expected expenses and leaves out what is not stated', () => {
    expect(
      numbers('dep.pdf', 'depreciation_report', {
        documentSpecific: {
          reportYear: '2023',
          currentCrfBalance: null,
          projectedShortfall: -5000,
          fundingStatus: 'critically_underfunded',
          majorExpensesNext5Years: [
            { item: 'Roof', year: 2027, estimatedCost: 400000 },
            { item: 'Pipes', year: 2028, estimatedCost: null },
          ],
          majorExpensesNext10Years: [{ item: 'Elevator', year: 2032, estimatedCost: 150000 }],
        },
      })
    ).toEqual([
      'Report year: 2023',
      'Projected surplus: $5,000',
      'Funding: critically underfunded',
      'Major expenses, next 5 years: At least $400,000 (2 items)',
      'Major expenses, years 6-10: $150,000 (1 item)',
    ])
  })

  it('includes levies and insurance amounts', () => {
    expect(
      numbers('fin.pdf', 'financial_statements', {
        documentSpecific: {
          crfBalance: 245000,
          crfAdequacy: 'unknown',
          specialLevies: [{ description: 'Roof', amount: null, status: 'approved' }],
          insuranceDetails: [
            { item: 'Water deductible', amount: '$250,000', page: 1 },
            { item: 'Claim in 2025', amount: null, page: 1 },
          ],
          reportMentions: [],
        },
      })
    ).toEqual([
      'Reserve fund (CRF): $245,000',
      'Levy: Roof: Amount not stated (approved)',
      'Insurance: Water deductible: $250,000',
    ])
  })
})
