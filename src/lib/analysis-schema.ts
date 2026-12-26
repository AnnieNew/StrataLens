import { z } from 'zod'
import { DocumentType } from '@/types'
import { REPORT_KINDS, REPORT_STATUSES } from '@/lib/document-facts'

export const RiskFlagSchema = z.object({
  severity: z.enum(['critical', 'high', 'medium', 'low']),
  category: z.enum([
    'special_levy',
    'litigation',
    'deferred_maintenance',
    'financial_health',
    'bylaw_restriction',
    'governance',
    'insurance',
    'parking_storage',
    'other',
  ]),
  title: z.string(),
  description: z.string(),
  sourceText: z.string().optional(),
  sourcePage: z.number().nullish(),
  recommendation: z.string().optional(),
})

export const AnalysisResultSchema = z.object({
  healthScore: z.number().min(0).max(100),
  healthRating: z.enum(['critical', 'poor', 'moderate', 'good', 'excellent']),
  executiveSummary: z.string(),
  riskFlags: z.array(RiskFlagSchema),
  keyFindings: z.array(z.string()),
  documentSpecific: z.record(z.string(), z.unknown()),
  recommendedActions: z.array(z.string()),
  analyzedAt: z.string(),
  omittedPages: z.array(z.number()).optional(),
})

export type AnalysisResult = z.infer<typeof AnalysisResultSchema>

// ─── What Claude is asked to return ───────────────────────────────────────────
// Structured outputs only return fields the schema names, so each document type
// spells out its documentSpecific fields. Fields are required (nullable where the
// document may not say) because optional fields make the schema costly to compile.

const expenseSchema = z.object({
  item: z.string(),
  year: z.number().nullable(),
  estimatedCost: z.number().nullable(),
})

// Asked of every document, because these turn up in any of them
const sharedFieldsSchema = z.object({
  documentDate: z.string().nullable(),
  insuranceDetails: z.array(
    z.object({ item: z.string(), amount: z.string().nullable(), page: z.number().nullable() })
  ),
  parkingStorage: z.array(z.object({ item: z.string(), page: z.number().nullable() })),
  reportMentions: z.array(
    z.object({
      report: z.enum(REPORT_KINDS),
      status: z.enum(REPORT_STATUSES),
      date: z.string().nullable(),
      page: z.number().nullable(),
    })
  ),
})

const documentSpecificSchemas = {
  meeting_minutes: z.object({
    meetingType: z.enum(['AGM', 'SGM', 'council', 'unknown']),
    attendanceIssues: z.boolean(),
    byLawAmendments: z.array(z.string()),
    deferredItems: z.array(z.object({ item: z.string(), estimatedCost: z.string().nullable() })),
    litigationMentions: z.array(z.string()),
    upcomingLevies: z.array(z.string()),
  }),
  financial_statements: z.object({
    fiscalYear: z.string(),
    crfBalance: z.number().nullable(),
    operatingFundBalance: z.number().nullable(),
    specialLevies: z.array(
      z.object({ description: z.string(), amount: z.number().nullable(), status: z.string() })
    ),
    arrearsAmount: z.number().nullable(),
    monthlyStrataFee: z.number().nullable(),
    crfAdequacy: z.enum(['underfunded', 'adequate', 'well-funded', 'unknown']),
    totalAnnualBudget: z.number().nullable(),
  }),
  depreciation_report: z.object({
    reportYear: z.string(),
    fullyFundedAmount: z.number().nullable(),
    currentCrfBalance: z.number().nullable(),
    projectedShortfall: z.number().nullable(),
    majorExpensesNext5Years: z.array(expenseSchema),
    majorExpensesNext10Years: z.array(expenseSchema),
    criticalComponents: z.array(z.string()),
    recommendedAnnualContribution: z.number().nullable(),
    currentAnnualContribution: z.number().nullable(),
    fundingStatus: z.enum([
      'critically_underfunded',
      'underfunded',
      'adequately_funded',
      'well_funded',
      'unknown',
    ]),
  }),
  bylaws_rules: z.object({
    shortTermRentalAllowed: z.boolean().nullable(),
    petsAllowed: z.boolean().nullable(),
    petRestrictions: z.array(z.string()),
    ageRestrictions: z.string().nullable(),
    renovationApprovalRequired: z.boolean(),
    notableRestrictions: z.array(z.string()),
    outdatedBylaws: z.array(z.string()),
    enforceability: z.enum(['standard', 'strict', 'unusual']),
  }),
} satisfies Record<DocumentType, z.ZodObject>

/** The schema Claude's reply must match. The route adds analyzedAt and omittedPages. */
export function getReplySchema(documentType: DocumentType) {
  return AnalysisResultSchema.omit({ analyzedAt: true, omittedPages: true }).extend({
    riskFlags: z.array(
      RiskFlagSchema.extend({
        sourceText: z.string(),
        sourcePage: z.number().nullable(),
        recommendation: z.string(),
      })
    ),
    documentSpecific: documentSpecificSchemas[documentType].extend(sharedFieldsSchema.shape),
  })
}
