/** Details that any type of strata document can hold, kept in its documentSpecific fields. */

export const REPORT_KINDS = ['depreciation_report', 'electrical_planning_report'] as const
export type ReportKind = (typeof REPORT_KINDS)[number]

export const REPORT_STATUSES = [
  'this_document',
  'completed',
  'planned',
  'postponed',
  'not_obtained',
  'unclear',
] as const
export type ReportStatus = (typeof REPORT_STATUSES)[number]

export const REPORT_LABELS: Record<ReportKind, string> = {
  depreciation_report: 'Depreciation report',
  electrical_planning_report: 'Electrical planning report',
}

const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  this_document: 'This document',
  completed: 'Completed',
  planned: 'Planned',
  postponed: 'Postponed',
  not_obtained: 'Not obtained',
  unclear: 'Mentioned',
}

export interface ReportMention {
  report: ReportKind
  status: ReportStatus
  date?: string
  page?: number
}

export interface DocumentFacts {
  documentDate?: string
  insurance: { item: string; amount?: string; page?: number }[]
  parkingStorage: { item: string; page?: number }[]
  reports: ReportMention[]
}

const records = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'object' && v !== null) : []
const optionalText = (value: unknown) => (typeof value === 'string' && value ? value : undefined)
const optionalPage = (value: unknown) => (typeof value === 'number' && value > 0 ? value : undefined)

/** Null for documents that were analyzed before these details were collected. */
export function getDocumentFacts(specific: Record<string, unknown>): DocumentFacts | null {
  if (!Array.isArray(specific.reportMentions)) return null
  return {
    documentDate: optionalText(specific.documentDate),
    insurance: records(specific.insuranceDetails).map((d) => ({
      item: String(d.item ?? ''),
      amount: optionalText(d.amount),
      page: optionalPage(d.page),
    })),
    parkingStorage: records(specific.parkingStorage).map((d) => ({
      item: String(d.item ?? ''),
      page: optionalPage(d.page),
    })),
    reports: records(specific.reportMentions)
      .filter((d) => REPORT_KINDS.includes(d.report as ReportKind))
      .map((d) => ({
        report: d.report as ReportKind,
        status: REPORT_STATUSES.includes(d.status as ReportStatus) ? (d.status as ReportStatus) : 'unclear',
        date: optionalText(d.date),
        page: optionalPage(d.page),
      })),
  }
}

export function describeReportMention({ status, date }: ReportMention): string {
  return REPORT_STATUS_LABELS[status] + (date ? `, ${date}` : '')
}

/**
 * Bylaws that BC law has made invalid. Older analyses reported rental bans and caps as if they
 * still applied, so read those from the old fields.
 */
export function getOutdatedBylaws(specific: Record<string, unknown>): string[] {
  if (Array.isArray(specific.outdatedBylaws)) return specific.outdatedBylaws.map(String)
  if (specific.rentalAllowed !== false && typeof specific.rentalCapPercent !== 'number') return []
  return [
    optionalText(specific.rentalRestrictions) ??
      (typeof specific.rentalCapPercent === 'number'
        ? `Rentals limited to ${specific.rentalCapPercent}% of units`
        : 'Rentals not allowed'),
  ]
}
