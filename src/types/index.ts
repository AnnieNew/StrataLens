export type DocumentType =
  | 'meeting_minutes'
  | 'financial_statements'
  | 'depreciation_report'
  | 'bylaws_rules'

export type DocumentStatus = 'uploading' | 'parsing' | 'analyzing' | 'complete' | 'error'

export type RiskSeverity = 'critical' | 'high' | 'medium' | 'low'
export type RiskCategory =
  | 'special_levy'
  | 'litigation'
  | 'deferred_maintenance'
  | 'financial_health'
  | 'bylaw_restriction'
  | 'governance'
  | 'insurance'
  | 'parking_storage'
  | 'other'

export type HealthRating = 'critical' | 'poor' | 'moderate' | 'good' | 'excellent'

export interface RiskFlag {
  severity: RiskSeverity
  category: RiskCategory
  title: string
  description: string
  sourceText?: string
  /** Page of the uploaded PDF the quote is on, counting from 1 */
  sourcePage?: number | null
}

export interface AnalysisResult {
  healthScore: number
  healthRating: HealthRating
  executiveSummary: string
  riskFlags: RiskFlag[]
  /** Only in analyses from before key findings were dropped. Not shown, but still compared across files. */
  keyFindings?: string[]
  documentSpecific: Record<string, unknown>
  analyzedAt: string
  /** Pages of a long document that were judged not relevant and left out of the analysis */
  omittedPages?: number[]
}

export interface StrataDocument {
  id: string
  propertyId: string
  name: string
  documentType: DocumentType
  status: DocumentStatus
  uploadedAt: string
  analyzedAt?: string
  fileSize: number
  pageCount?: number
  analysis?: AnalysisResult
  errorMessage?: string
}

/** Something that several of a property's documents mention */
export interface CrossFileIssue {
  title: string
  category: RiskCategory
  severity: RiskSeverity
  status: 'ongoing' | 'recurring' | 'resolved' | 'unclear'
  summary: string
  /** Where it is mentioned, oldest document first */
  mentions: { docName: string; docDate?: string; page?: number; text: string }[]
}

export interface CrossFileCheck {
  /** Identifies the analyses that were compared, so that the check runs again when they change */
  key: string
  checkedAt: string
  issues: CrossFileIssue[]
}

export interface Property {
  id: string
  name: string
  address?: string
  createdAt: string
  updatedAt: string
  documentIds: string[]
  notes?: string
  crossFileCheck?: CrossFileCheck
}

export interface AppState {
  properties: Record<string, Property>
  documents: Record<string, StrataDocument>
  version: number
}

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  meeting_minutes: 'Meeting Minutes',
  financial_statements: 'Financial Statements',
  depreciation_report: 'Depreciation Report',
  bylaws_rules: 'Bylaws & Rules',
}

export const DOCUMENT_TYPE_DESCRIPTIONS: Record<DocumentType, string> = {
  meeting_minutes: 'AGM/SGM minutes — disputes, deferred repairs, bylaw changes',
  financial_statements: 'Contingency reserve fund, operating fund, special levies',
  depreciation_report: 'Long-term maintenance plans and cost projections',
  bylaws_rules: 'Strata bylaws, short-term rentals, pets, age limits, renovation rules',
}

export const RISK_CATEGORY_LABELS: Record<RiskCategory, string> = {
  special_levy: 'Special Levy',
  litigation: 'Litigation',
  deferred_maintenance: 'Deferred Maintenance',
  financial_health: 'Financial Health',
  bylaw_restriction: 'Bylaw Restriction',
  governance: 'Governance',
  insurance: 'Insurance',
  parking_storage: 'Parking & Storage',
  other: 'Other',
}
