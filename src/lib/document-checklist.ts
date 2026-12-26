import { DocumentType } from '@/types'
import { ReportKind, describeReportMention, getDocumentFacts } from './document-facts'
import type { AnalyzedDocument } from './report'

export interface ChecklistItem {
  title: string
  status: 'missing' | 'outdated'
  detail: string
}

// https://www2.gov.bc.ca/gov/content/housing-tenancy/strata-housing/operating-a-strata/repairs-and-maintenance/depreciation-reports/depreciation-report-requirements
const DEPRECIATION_RULE =
  'Stratas with five or more lots need a new one every five years. For most existing stratas the deadline is July 1, 2026 in Metro Vancouver, the Fraser Valley and Greater Victoria, and July 1, 2027 elsewhere in BC.'
const DEPRECIATION_MAX_AGE_YEARS = 5
// https://www2.gov.bc.ca/gov/content/housing-tenancy/strata-housing/operating-a-strata/the-environment/electrical-planning-report
const ELECTRICAL_RULE =
  'Most stratas with five or more lots need one by December 31, 2026 in Metro Vancouver, the Fraser Valley and Greater Victoria, and by December 31, 2028 elsewhere in BC.'
const MINUTES_MAX_AGE_YEARS = 1

/** The last day a date can mean, so that "2021" is not called outdated before 2021 has fully aged */
function latestDay(date: string | undefined): Date | null {
  const match = date?.match(/((?:19|20)\d{2})(?:-(\d{2})(?!\d)(?:-(\d{2}))?)?(?!.*(?:19|20)\d{2})/)
  if (!match) return null
  const [, year, month, day] = match
  if (month && day) return new Date(Number(year), Number(month) - 1, Number(day))
  return new Date(Number(year), month ? Number(month) : 12, 0)
}

function isOlderThan(date: string | undefined, years: number, today: Date): boolean {
  const day = latestDay(date)
  if (!day) return false
  day.setFullYear(day.getFullYear() + years)
  return day < today
}

const newest = (dates: (string | undefined)[]): string | undefined =>
  dates
    .filter((d) => latestDay(d) !== null)
    .sort((a, b) => latestDay(b)!.getTime() - latestDay(a)!.getTime())[0]

/** Documents and facts a buyer would normally want that the analyzed files don't have. */
export function buildDocumentChecklist(
  analyzedDocs: AnalyzedDocument[],
  today: Date = new Date()
): ChecklistItem[] {
  const docs = analyzedDocs.map((doc) => ({
    doc,
    specific: doc.analysis.documentSpecific,
    facts: getDocumentFacts(doc.analysis.documentSpecific),
  }))
  const items: ChecklistItem[] = []

  /** The files that are this report, and what the other files say about it */
  const findReport = (kind: ReportKind) => {
    const isReport = ({ doc, facts }: (typeof docs)[number]) => {
      const itself = facts?.reports.filter((m) => m.status === 'this_document') ?? []
      if (itself.length > 0) return itself.some((m) => m.report === kind)
      return kind === 'depreciation_report' && doc.documentType === kind
    }
    const mentions = docs.flatMap(({ doc, facts }) =>
      (facts?.reports ?? [])
        .filter((m) => m.report === kind && m.status !== 'this_document')
        .map((m) => `${describeReportMention(m)} (${doc.name}${m.page ? `, page ${m.page}` : ''})`)
    )
    return {
      files: docs.filter(isReport),
      mentioned: mentions.length > 0 ? ` What the files say about it: ${mentions.join('; ')}.` : '',
    }
  }

  const depreciation = findReport('depreciation_report')
  if (depreciation.files.length === 0) {
    items.push({
      title: 'Depreciation report',
      status: 'missing',
      detail: `Not among the analyzed files. ${DEPRECIATION_RULE}${depreciation.mentioned}`,
    })
  } else {
    const date = newest(
      depreciation.files.map(
        ({ facts, specific }) =>
          facts?.reports.find((m) => m.status === 'this_document')?.date ??
          (specific.reportYear ? String(specific.reportYear) : facts?.documentDate)
      )
    )
    if (isOlderThan(date, DEPRECIATION_MAX_AGE_YEARS, today)) {
      items.push({
        title: 'Depreciation report',
        status: 'outdated',
        detail: `The newest one is from ${date}, more than five years ago. ${DEPRECIATION_RULE}${depreciation.mentioned}`,
      })
    }
  }

  const electrical = findReport('electrical_planning_report')
  if (electrical.files.length === 0) {
    items.push({
      title: 'Electrical planning report',
      status: 'missing',
      detail: `Not among the analyzed files. ${ELECTRICAL_RULE}${electrical.mentioned}`,
    })
  }

  const ofType = (type: DocumentType) => docs.filter(({ doc }) => doc.documentType === type)
  const minutes = ofType('meeting_minutes')
  if (minutes.length === 0) {
    items.push({
      title: 'Meeting minutes',
      status: 'missing',
      detail: 'Not among the analyzed files. Minutes are where leaks, disputes and planned levies usually first come up.',
    })
  } else {
    const date = newest(minutes.map(({ facts }) => facts?.documentDate))
    // Without a date for every file, the newest one might be an undated one
    const allDated = minutes.every(({ facts }) => latestDay(facts?.documentDate))
    if (allDated && isOlderThan(date, MINUTES_MAX_AGE_YEARS, today)) {
      items.push({
        title: 'Meeting minutes',
        status: 'outdated',
        detail: `The newest ones are from ${date}, more than a year ago. Ask for the minutes since then.`,
      })
    }
  }
  if (ofType('financial_statements').length === 0) {
    items.push({
      title: 'Financial statements or budget',
      status: 'missing',
      detail: 'Not among the analyzed files. They show the reserve fund balance, unpaid fees and levies.',
    })
  }
  if (ofType('bylaws_rules').length === 0) {
    items.push({
      title: 'Bylaws and rules',
      status: 'missing',
      detail: 'Not among the analyzed files. They hold the limits on pets, short-term rentals, age and renovations.',
    })
  }

  const facts = docs.flatMap((d) => d.facts ?? [])
  if (!facts.some((f) => f.insurance.some((i) => /deductible/i.test(i.item) && i.amount))) {
    items.push({
      title: 'Insurance deductibles',
      status: 'missing',
      detail:
        'No deductible amount was found. Ask for the insurance summary that comes with the Form B, because the strata can charge its deductible to the owner responsible for a loss.',
    })
  }
  if (!facts.some((f) => f.parkingStorage.length > 0)) {
    items.push({
      title: 'Parking and storage rights',
      status: 'missing',
      detail:
        'Nothing was found on how stalls and lockers are held. The Form B lists the ones allocated to the unit; ask whether that right passes to the buyer.',
    })
  }
  return items
}

/** How many files were analyzed before insurance, parking and report details were collected */
export function countOlderAnalyses(analyzedDocs: AnalyzedDocument[]): number {
  return analyzedDocs.filter((doc) => !getDocumentFacts(doc.analysis.documentSpecific)).length
}
