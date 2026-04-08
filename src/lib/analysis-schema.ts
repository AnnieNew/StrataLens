import { z } from 'zod'

export const RiskFlagSchema = z.object({
  severity: z.enum(['critical', 'high', 'medium', 'low']),
  category: z.enum([
    'special_levy',
    'litigation',
    'deferred_maintenance',
    'financial_health',
    'bylaw_restriction',
    'governance',
    'other',
  ]),
  title: z.string(),
  description: z.string(),
  sourceText: z.string().optional(),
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
})

export type AnalysisResult = z.infer<typeof AnalysisResultSchema>

// JSON Schema for Claude's structured output enforcement
export const analysisJsonSchema = {
  type: 'object',
  properties: {
    healthScore: { type: 'number', minimum: 0, maximum: 100 },
    healthRating: { type: 'string', enum: ['critical', 'poor', 'moderate', 'good', 'excellent'] },
    executiveSummary: { type: 'string' },
    riskFlags: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['critical', 'high', 'medium', 'low'] },
          category: {
            type: 'string',
            enum: [
              'special_levy',
              'litigation',
              'deferred_maintenance',
              'financial_health',
              'bylaw_restriction',
              'governance',
              'other',
            ],
          },
          title: { type: 'string' },
          description: { type: 'string' },
          sourceText: { type: 'string' },
          recommendation: { type: 'string' },
        },
        required: ['severity', 'category', 'title', 'description'],
      },
    },
    keyFindings: { type: 'array', items: { type: 'string' } },
    documentSpecific: { type: 'object' },
    recommendedActions: { type: 'array', items: { type: 'string' } },
    analyzedAt: { type: 'string' },
  },
  required: [
    'healthScore',
    'healthRating',
    'executiveSummary',
    'riskFlags',
    'keyFindings',
    'documentSpecific',
    'recommendedActions',
    'analyzedAt',
  ],
}
