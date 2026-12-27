import type { AnalyzedDocument } from './report'
import { getDocumentFacts } from './document-facts'
import { formatCurrency } from './utils'

export interface KeyNumber {
  label: string
  value: string
}

const records = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'object' && v !== null) : []
const words = (value: unknown) => String(value).replace(/_/g, ' ')

/** "$450,000 (3 items)" for a list of expected expenses */
function describeExpenses(value: unknown): string | null {
  const expenses = records(value)
  if (expenses.length === 0) return null
  const count = `${expenses.length} item${expenses.length !== 1 ? 's' : ''}`
  const costs = expenses.map((e) => e.estimatedCost).filter((c): c is number => typeof c === 'number')
  if (costs.length === 0) return `${count}, no costs given`
  const total = formatCurrency(costs.reduce((sum, c) => sum + c, 0))
  return `${costs.length < expenses.length ? 'At least ' : ''}${total} (${count})`
}

/**
 * The few facts about a document that the property report shows. Leaves out what the document
 * doesn't state; the document's own page and the Excel export have every detail.
 */
export function getKeyNumbers({ documentType, analysis }: AnalyzedDocument): KeyNumber[] {
  const data = analysis.documentSpecific
  const facts = getDocumentFacts(data)
  const rows: KeyNumber[] = []
  const add = (label: string, value: unknown) => {
    if (value === null || value === undefined || value === '') return
    if (value === 'unknown') return
    rows.push({ label, value: words(value) })
  }
  const addMoney = (label: string, value: unknown) =>
    add(label, typeof value === 'number' ? formatCurrency(value) : value)
  const addYesNo = (label: string, value: unknown) =>
    add(label, typeof value === 'boolean' ? (value ? 'Yes' : 'No') : null)

  switch (documentType) {
    case 'meeting_minutes':
      add('Meeting', data.meetingType)
      add('Date', facts?.documentDate)
      if (data.attendanceIssues === true) add('Attendance issues', 'Yes')
      break
    case 'financial_statements':
      add('Fiscal year', data.fiscalYear)
      addMoney('Reserve fund (CRF)', data.crfBalance)
      add('Reserve fund level', data.crfAdequacy)
      addMoney('Operating fund', data.operatingFundBalance)
      addMoney('Monthly strata fee', data.monthlyStrataFee)
      addMoney('Unpaid by owners', data.arrearsAmount)
      for (const levy of records(data.specialLevies)) {
        const amount = levy.amount == null ? 'Amount not stated' : formatCurrency(levy.amount)
        add(`Levy: ${levy.description ?? ''}`, levy.status ? `${amount} (${levy.status})` : amount)
      }
      break
    case 'depreciation_report':
      add('Report year', data.reportYear)
      addMoney('Reserve fund (CRF)', data.currentCrfBalance)
      addMoney('Fully funded amount', data.fullyFundedAmount)
      if (typeof data.projectedShortfall === 'number') {
        const surplus = data.projectedShortfall < 0
        addMoney(surplus ? 'Projected surplus' : 'Projected shortfall', Math.abs(data.projectedShortfall))
      }
      add('Funding', data.fundingStatus)
      addMoney('Yearly contribution now', data.currentAnnualContribution)
      addMoney('Yearly contribution the report calls for', data.recommendedAnnualContribution)
      add('Major expenses, next 5 years', describeExpenses(data.majorExpensesNext5Years))
      add('Major expenses, years 6-10', describeExpenses(data.majorExpensesNext10Years))
      break
    case 'bylaws_rules':
      addYesNo('Short-term rentals allowed', data.shortTermRentalAllowed)
      addYesNo('Pets allowed', data.petsAllowed)
      add('Age restriction', data.ageRestrictions)
      addYesNo('Renovations need approval', data.renovationApprovalRequired)
      break
  }
  for (const { item, amount } of facts?.insurance ?? []) {
    if (amount) add(`Insurance: ${item}`, amount)
  }
  return rows
}
