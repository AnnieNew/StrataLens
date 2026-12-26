import type { Cell, CellObject, Row } from 'write-excel-file/browser'
import {
  DOCUMENT_TYPE_LABELS,
  DocumentStatus,
  DocumentType,
  Property,
  RISK_CATEGORY_LABELS,
  RiskFlag,
  RiskSeverity,
  StrataDocument,
} from '@/types'
import { STATUS_LABELS as ISSUE_STATUS_LABELS, getCurrentCheck } from './cross-file'
import { buildDocumentChecklist } from './document-checklist'
import { REPORT_LABELS, describeReportMention, getDocumentFacts, getOutdatedBylaws } from './document-facts'
import { AnalyzedDocument, buildPropertyReport, getDisclaimer } from './report'
import { formatDate, formatPageList } from './utils'

interface CellPosition {
  row: number
  column: number
}

export interface ReportSheet {
  sheet: string
  data: Row[]
  columns: { width: number }[]
  stickyRowsCount?: number
  autoFilter?: { from: CellPosition; to: CellPosition }
  orientation: 'landscape'
}

const MAX_CELL_LENGTH = 32_767 // Excel refuses to open longer cells
const DATE_FORMAT = 'yyyy-mm-dd hh:mm'
const MONEY_FORMAT = '$#,##0;-$#,##0'

const STATUS_LABELS: Record<DocumentStatus, string> = {
  uploading: 'In progress',
  parsing: 'In progress',
  analyzing: 'In progress',
  complete: 'Analyzed',
  error: 'Failed',
}

const SEVERITY_COLORS: Record<RiskSeverity, string> = {
  critical: '#FECACA',
  high: '#FED7AA',
  medium: '#FEF08A',
  low: '#DBEAFE',
}

// ─── Cells ─────────────────────────────────────────────────────────────────

function text(value: string, style: Partial<CellObject> = {}): Cell {
  // Control characters, which PDF text can contain, are not valid in an xlsx file
  const clean = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
  if (!clean) return null
  return {
    value: clean.slice(0, MAX_CELL_LENGTH),
    type: String,
    wrap: true,
    alignVertical: 'top',
    ...style,
  } as Cell
}

/** Left-aligned, so that short numbers don't run into the text column beside them */
function number(value: number, format?: string): Cell {
  return { value, type: Number, format, alignVertical: 'top', align: 'left' }
}

function money(value: number): Cell {
  return { value, type: Number, format: MONEY_FORMAT, alignVertical: 'top', align: 'right' }
}

function severityCell(severity: RiskSeverity): Cell {
  return text(capitalize(severity), {
    fontWeight: 'bold',
    backgroundColor: SEVERITY_COLORS[severity],
  })
}

function date(iso: string | undefined): Cell {
  if (!iso) return null
  const d = new Date(iso)
  // Excel dates have no time zone and are written as UTC, so shift to show the user's local time
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000)
  return { value: local, type: Date, format: DATE_FORMAT, alignVertical: 'top', align: 'left' }
}

function headerRow(...titles: string[]): Row {
  return titles.map((title) =>
    text(title, { fontWeight: 'bold', textColor: '#FFFFFF', backgroundColor: '#1D4ED8' })
  )
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

/** A sheet that is one table: frozen header row with filter buttons */
function tableSheet(sheet: string, columns: [title: string, width: number][], rows: Row[]): ReportSheet {
  return {
    sheet,
    data: [headerRow(...columns.map(([title]) => title)), ...rows],
    columns: columns.map(([, width]) => ({ width })),
    stickyRowsCount: 1,
    // `autoFilter: true` only works for sheets made from objects, so give the range
    autoFilter: { from: { row: 1, column: 1 }, to: { row: rows.length + 1, column: columns.length } },
    orientation: 'landscape',
  }
}

// ─── Document details ──────────────────────────────────────────────────────

type FieldKind = 'text' | 'money' | 'yesNo' | 'list'

const DETAIL_FIELDS: Record<DocumentType, [key: string, label: string, kind: FieldKind][]> = {
  meeting_minutes: [
    ['meetingType', 'Meeting type', 'text'],
    ['attendanceIssues', 'Attendance issues', 'yesNo'],
    ['litigationMentions', 'Litigation mention', 'list'],
    ['upcomingLevies', 'Upcoming special levy', 'list'],
    ['deferredItems', 'Deferred maintenance', 'list'],
    ['byLawAmendments', 'Bylaw amendment', 'list'],
  ],
  financial_statements: [
    ['fiscalYear', 'Fiscal year', 'text'],
    ['crfBalance', 'CRF balance', 'money'],
    ['operatingFundBalance', 'Operating fund', 'money'],
    ['totalAnnualBudget', 'Total annual budget', 'money'],
    ['monthlyStrataFee', 'Monthly strata fee', 'money'],
    ['arrearsAmount', 'Arrears', 'money'],
    ['crfAdequacy', 'CRF adequacy', 'text'],
    ['specialLevies', 'Special levy', 'list'],
  ],
  depreciation_report: [
    ['reportYear', 'Report year', 'text'],
    ['fullyFundedAmount', 'Fully funded amount', 'money'],
    ['currentCrfBalance', 'Current CRF balance', 'money'],
    ['projectedShortfall', 'Projected shortfall (negative means surplus)', 'money'],
    ['recommendedAnnualContribution', 'Recommended annual contribution', 'money'],
    ['currentAnnualContribution', 'Current annual contribution', 'money'],
    ['fundingStatus', 'Funding status', 'text'],
    ['criticalComponents', 'Critical component', 'list'],
    ['majorExpensesNext5Years', 'Major expense, next 5 years', 'list'],
    ['majorExpensesNext10Years', 'Major expense, next 6-10 years', 'list'],
  ],
  bylaws_rules: [
    ['shortTermRentalAllowed', 'Short-term rental allowed', 'yesNo'],
    ['petsAllowed', 'Pets allowed', 'yesNo'],
    ['petRestrictions', 'Pet restriction', 'list'],
    ['ageRestrictions', 'Age restrictions', 'text'],
    ['renovationApprovalRequired', 'Renovation approval required', 'yesNo'],
    ['notableRestrictions', 'Notable restriction', 'list'],
    ['outdatedBylaws', 'Bylaw no longer valid under BC law', 'list'],
    ['enforceability', 'Enforceability', 'text'],
  ],
}

/** An amount as a number Excel can add up, or as text when the document gave something like "$5,000-$8,000" */
function amountCell(value: unknown): Cell {
  if (typeof value === 'number') return money(value)
  return value === null || value === undefined ? null : text(String(value), { align: 'right' })
}

/** The Detail, Year and Amount cells for one item of a list, which is a string or an expense or levy */
function listItemCells(item: unknown): Row {
  if (typeof item !== 'object' || item === null) return [text(String(item)), null, null]
  const obj = item as Record<string, unknown>
  const name = String(obj.item ?? obj.description ?? '')
  const detail = obj.status ? `${name} (${String(obj.status)})` : name
  const year =
    typeof obj.year === 'number' ? number(obj.year) : obj.year ? text(String(obj.year)) : null
  return [text(detail), year, amountCell(obj.estimatedCost ?? obj.amount)]
}

function detailRows(doc: AnalyzedDocument): Row[] {
  const rows: Row[] = []
  const specific = doc.analysis.documentSpecific
  const addRow = (label: string, ...cells: Row) =>
    rows.push([text(doc.name), text(DOCUMENT_TYPE_LABELS[doc.documentType]), text(label), ...cells])

  for (const [key, label, kind] of DETAIL_FIELDS[doc.documentType]) {
    const value =
      key === 'outdatedBylaws' ? getOutdatedBylaws(specific) : specific[key]
    const add = (...cells: Row) => addRow(label, ...cells)

    if (kind === 'list') {
      const items = Array.isArray(value) ? value : []
      if (items.length === 0) add(text('None found'), null, null)
      for (const item of items) add(...listItemCells(item))
    } else if (value === null || value === undefined || value === '') {
      add(text('Not stated'), null, null)
    } else if (kind === 'money') {
      add(null, null, amountCell(value))
    } else if (kind === 'yesNo') {
      add(text(value === true ? 'Yes' : value === false ? 'No' : String(value)), null, null)
    } else {
      add(text(capitalize(String(value).replace(/_/g, ' '))), null, null)
    }
  }

  // Null for documents analyzed before these were collected
  const facts = getDocumentFacts(specific)
  if (facts) {
    const onPage = (page?: number) => (page ? ` (page ${page})` : '')
    addRow('Document date', text(facts.documentDate ?? 'Not stated'), null, null)
    for (const { item, amount, page } of facts.insurance) {
      addRow('Insurance', text(item + onPage(page)), null, amount ? text(amount, { align: 'right' }) : null)
    }
    for (const { item, page } of facts.parkingStorage) {
      addRow('Parking and storage', text(item + onPage(page)), null, null)
    }
    for (const mention of facts.reports) {
      addRow(REPORT_LABELS[mention.report], text(describeReportMention(mention) + onPage(mention.page)), null, null)
    }
  }
  return rows
}

// ─── Workbook ──────────────────────────────────────────────────────────────

/** Everything the report says about a risk, in one cell */
function riskDetails(risk: RiskFlag): string {
  const page = risk.sourcePage ? ` (page ${risk.sourcePage})` : ''
  return [
    risk.description,
    risk.recommendation && `Recommendation: ${risk.recommendation}`,
    risk.sourceText && `Quote: "${risk.sourceText}"${page}`,
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * Build the sheets of the Excel report. The first sheet holds the whole report, because some
 * apps and previews hide the sheet tabs. The others repeat it as tables to sort and filter.
 */
export function buildReportSheets(
  property: Property,
  documents: StrataDocument[],
  exportedAt: Date = new Date()
): ReportSheet[] {
  const { analyzedDocs, risks, score, rating, minutes } = buildPropertyReport(documents)
  const crossFileCheck = getCurrentCheck(property, analyzedDocs)
  const label = (value: string) => text(value, { fontWeight: 'bold' })
  const countRisks = (severity: RiskSeverity) => risks.filter((r) => r.severity === severity).length

  /** A titled table on the Report sheet. All its tables share the same five columns. */
  const section = (title: string, header: string[], rows: Row[]): Row[] => [
    [],
    [text(title, { fontWeight: 'bold', fontSize: 14, wrap: false })],
    ...(rows.length > 0 ? [headerRow(...header), ...rows] : [[text('None found')]]),
  ]

  const report: ReportSheet = {
    sheet: 'Report',
    columns: [{ width: 34 }, { width: 28 }, { width: 14 }, { width: 16 }, { width: 100 }],
    orientation: 'landscape',
    data: [
      [text('StrataLens Analysis Report', { fontWeight: 'bold', fontSize: 16, wrap: false })],
      [],
      [label('Property'), text(property.name, { wrap: false })],
      ...(property.address ? [[label('Address'), text(property.address, { wrap: false })]] : []),
      [label('Exported'), date(exportedAt.toISOString())],
      [label('Files analyzed'), text(`${analyzedDocs.length} of ${documents.length}`)],
      [label('Overall health score (0-100)'), number(score)],
      [label('Overall rating'), text(capitalize(rating))],
      ...(['critical', 'high', 'medium', 'low'] as const).map((severity): Row => [
        label(`${capitalize(severity)} risks`),
        number(countRisks(severity)),
      ]),
      ...(minutes
        ? section(
            'From the meeting minutes',
            ['Topic', 'File', 'Severity', 'Page', 'Details'],
            minutes.topics.flatMap((topic) =>
              topic.items.map((item): Row => [
                text(topic.title, { fontWeight: 'bold' }),
                text(item.docName),
                item.severity ? severityCell(item.severity) : null,
                item.page ? number(item.page) : null,
                text(item.title ? `${item.title}\n${item.text}` : item.text),
              ])
            )
          )
        : []),
      ...(crossFileCheck
        ? section(
            'Seen in more than one document',
            ['Issue', 'File', 'Severity', 'Page', 'Details'],
            crossFileCheck.issues.flatMap((issue): Row[] => [
              [
                text(issue.title, { fontWeight: 'bold' }),
                text(ISSUE_STATUS_LABELS[issue.status]),
                severityCell(issue.severity),
                null,
                text(`${issue.summary}\nRecommendation: ${issue.recommendation}`),
              ],
              ...issue.mentions.map((mention): Row => [
                null,
                text(mention.docName),
                null,
                mention.page ? number(mention.page) : null,
                text(mention.text),
              ]),
            ])
          )
        : []),
      ...section(
        'Missing or outdated documents',
        ['Document', 'Status', ' ', ' ', 'Details'],
        buildDocumentChecklist(analyzedDocs, exportedAt).map((item) => [
          text(item.title, { fontWeight: 'bold' }),
          text(capitalize(item.status)),
          null,
          null,
          text(item.detail),
        ])
      ),
      ...section(
        'Files',
        ['File', 'Document type', 'Health score', 'Rating', 'Summary'],
        documents.map((doc) =>
          doc.status === 'complete' && doc.analysis
            ? [
                text(doc.name),
                text(DOCUMENT_TYPE_LABELS[doc.documentType]),
                number(doc.analysis.healthScore),
                text(capitalize(doc.analysis.healthRating)),
                text(doc.analysis.executiveSummary),
              ]
            : [
                text(doc.name),
                null,
                null,
                text(STATUS_LABELS[doc.status]),
                text(doc.errorMessage ?? 'Not analyzed'),
              ]
        )
      ),
      ...section(
        `Risks (${risks.length})`,
        ['Risk', 'File', 'Severity', 'Page', 'Details'],
        risks.map((risk) => [
          text(risk.title, { fontWeight: 'bold' }),
          text(risk.docName),
          severityCell(risk.severity),
          risk.sourcePage ? number(risk.sourcePage) : null,
          text(riskDetails(risk)),
        ])
      ),
      ...section(
        'Key findings',
        ['Document type', 'File', ' ', ' ', 'Finding'],
        analyzedDocs.flatMap((doc) =>
          doc.analysis.keyFindings.map((finding): Row => [
            text(DOCUMENT_TYPE_LABELS[doc.documentType]),
            text(doc.name),
            null,
            null,
            text(finding),
          ])
        )
      ),
      ...section(
        'Recommended actions',
        ['Document type', 'File', ' ', ' ', 'Action'],
        analyzedDocs.flatMap((doc) =>
          doc.analysis.recommendedActions.map((action): Row => [
            text(DOCUMENT_TYPE_LABELS[doc.documentType]),
            text(doc.name),
            null,
            null,
            text(action),
          ])
        )
      ),
      ...section(
        'Document details',
        ['Item', 'File', 'Year', 'Amount (CAD)', 'Detail'],
        analyzedDocs
          .flatMap(detailRows)
          .map(([file, , item, detail, year, amount]) => [
            item,
            file,
            year,
            // Left-aligned here, because the detail text comes right after it
            amount && ({ ...(amount as CellObject), align: 'left' } as Cell),
            detail,
          ])
      ),
      [],
      [
        text(
          'The other sheets in this workbook hold the same information as tables you can sort and filter.',
          { wrap: false }
        ),
      ],
      // Merged cells do not grow to fit their text, so the height is set here
      [
        text(getDisclaimer(formatDate(exportedAt.toISOString())), {
          columnSpan: 5,
          height: 48,
          fontStyle: 'italic',
          textColor: '#6B7280',
        }),
      ],
    ],
  }

  const files = tableSheet(
    'Files',
    [
      ['File', 40],
      ['Status', 13],
      ['Document type', 22],
      ['Uploaded', 18],
      ['Analyzed', 18],
      ['Size (MB)', 11],
      ['Health score', 14],
      ['Rating', 12],
      ['Risks found', 13],
      ['Pages not analyzed', 22],
      ['Note', 50],
    ],
    documents.map((doc) => {
      const analysis = doc.status === 'complete' ? doc.analysis : undefined
      const omitted = analysis?.omittedPages ?? []
      return [
        text(doc.name),
        text(STATUS_LABELS[doc.status]),
        // The type is only a placeholder until the file has been analyzed
        analysis ? text(DOCUMENT_TYPE_LABELS[doc.documentType]) : null,
        date(doc.uploadedAt),
        date(analysis?.analyzedAt),
        number(doc.fileSize / (1024 * 1024), '0.00'),
        analysis ? number(analysis.healthScore) : null,
        analysis ? text(capitalize(analysis.healthRating)) : null,
        analysis ? number(analysis.riskFlags.length) : null,
        omitted.length > 0 ? text(formatPageList(omitted)) : null,
        doc.status === 'error'
          ? text(doc.errorMessage ?? 'Analysis failed')
          : omitted.length > 0
          ? text('Some pages looked irrelevant and were left out of the analysis.')
          : null,
      ]
    })
  )

  const riskSheet = tableSheet(
    'Risks',
    [
      ['Severity', 12],
      ['Category', 22],
      ['Risk', 32],
      ['Description', 60],
      ['Recommendation', 50],
      ['File', 32],
      ['Page', 9],
      ['Quote from the file', 60],
    ],
    risks.map((risk) => [
      severityCell(risk.severity),
      text(RISK_CATEGORY_LABELS[risk.category]),
      text(risk.title),
      text(risk.description),
      text(risk.recommendation ?? ''),
      text(risk.docName),
      risk.sourcePage ? number(risk.sourcePage) : null,
      text(risk.sourceText ?? ''),
    ])
  )

  const findings = tableSheet(
    'Findings and actions',
    [
      ['File', 40],
      ['Type', 22],
      ['Text', 110],
    ],
    analyzedDocs.flatMap((doc) => [
      ...doc.analysis.keyFindings.map((f): Row => [text(doc.name), text('Key finding'), text(f)]),
      ...doc.analysis.recommendedActions.map((a): Row => [
        text(doc.name),
        text('Recommended action'),
        text(a),
      ]),
    ])
  )

  const details = tableSheet(
    'Document details',
    [
      ['File', 40],
      ['Document type', 22],
      ['Item', 34],
      ['Detail', 70],
      ['Year', 9],
      ['Amount (CAD)', 18],
    ],
    analyzedDocs.flatMap(detailRows)
  )

  return [report, files, riskSheet, findings, details]
}

/** File name for the export, without characters that Windows or macOS reject */
export function getExportFileName(propertyName: string, exportedAt: Date = new Date()): string {
  const name = propertyName.replace(/[\\/:*?"<>|\u0000-\u001F]+/g, '-').trim().slice(0, 100)
  const day = [exportedAt.getFullYear(), exportedAt.getMonth() + 1, exportedAt.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-')
  return `StrataLens - ${name} - ${day}.xlsx`
}

/** Create the Excel report in the browser and download it */
export async function downloadExcelReport(
  property: Property,
  documents: StrataDocument[]
): Promise<void> {
  // Loaded on demand so that the page stays small for people who never export
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const now = new Date()
  // Without a default font, bold cells get a different font from the rest
  await writeExcelFile(buildReportSheets(property, documents, now), {
    fontFamily: 'Calibri',
    fontSize: 11,
  }).toFile(getExportFileName(property.name, now))
}
