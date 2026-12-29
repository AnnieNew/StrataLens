import { describe, it, expect } from 'vitest'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { RiskFlagSchema, AnalysisResultSchema, getReplySchema } from '../analysis-schema'
import { getUserPrompt } from '../prompts'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function validRiskFlag() {
  return {
    severity: 'high' as const,
    category: 'special_levy' as const,
    title: 'Upcoming special levy',
    description: 'A $50,000 special levy has been approved for roof replacement.',
  }
}

function validAnalysisResult() {
  return {
    healthScore: 72,
    healthRating: 'good' as const,
    executiveSummary: 'The strata is in generally good financial health.',
    riskFlags: [validRiskFlag()],
    keyFindings: ['CRF is well funded', 'No active litigation'],
    documentSpecific: { fiscalYear: '2023', crfBalance: 245000 },
    recommendedActions: ['Review the approved special levy timeline'],
    analyzedAt: new Date().toISOString(),
  }
}

// ─── RiskFlagSchema ───────────────────────────────────────────────────────────

describe('RiskFlagSchema', () => {
  it('accepts a valid risk flag', () => {
    expect(RiskFlagSchema.safeParse(validRiskFlag()).success).toBe(true)
  })

  it('accepts optional fields when present', () => {
    const flag = {
      ...validRiskFlag(),
      sourceText: 'Motion carried at AGM',
      recommendation: 'Budget for the levy now',
    }
    expect(RiskFlagSchema.safeParse(flag).success).toBe(true)
  })

  it('accepts all valid severity values', () => {
    const severities = ['critical', 'high', 'medium', 'low'] as const
    for (const severity of severities) {
      expect(RiskFlagSchema.safeParse({ ...validRiskFlag(), severity }).success).toBe(true)
    }
  })

  it('rejects unknown severity', () => {
    const flag = { ...validRiskFlag(), severity: 'urgent' }
    expect(RiskFlagSchema.safeParse(flag).success).toBe(false)
  })

  it('accepts all valid category values', () => {
    const categories = [
      'special_levy', 'litigation', 'deferred_maintenance',
      'financial_health', 'bylaw_restriction', 'governance',
      'insurance', 'parking_storage', 'other',
    ] as const
    for (const category of categories) {
      expect(RiskFlagSchema.safeParse({ ...validRiskFlag(), category }).success).toBe(true)
    }
  })

  it('rejects unknown category', () => {
    const flag = { ...validRiskFlag(), category: 'unknown_category' }
    expect(RiskFlagSchema.safeParse(flag).success).toBe(false)
  })

  it('rejects flag missing required title', () => {
    const { title: _, ...flag } = validRiskFlag()
    expect(RiskFlagSchema.safeParse(flag).success).toBe(false)
  })

  it('rejects flag missing required description', () => {
    const { description: _, ...flag } = validRiskFlag()
    expect(RiskFlagSchema.safeParse(flag).success).toBe(false)
  })
})

// ─── AnalysisResultSchema ─────────────────────────────────────────────────────

describe('AnalysisResultSchema', () => {
  it('accepts a valid analysis result', () => {
    expect(AnalysisResultSchema.safeParse(validAnalysisResult()).success).toBe(true)
  })

  it('accepts all valid healthRating values', () => {
    const ratings = ['critical', 'poor', 'moderate', 'good', 'excellent'] as const
    for (const healthRating of ratings) {
      expect(
        AnalysisResultSchema.safeParse({ ...validAnalysisResult(), healthRating }).success
      ).toBe(true)
    }
  })

  it('rejects healthScore below 0', () => {
    const result = { ...validAnalysisResult(), healthScore: -1 }
    expect(AnalysisResultSchema.safeParse(result).success).toBe(false)
  })

  it('rejects healthScore above 100', () => {
    const result = { ...validAnalysisResult(), healthScore: 101 }
    expect(AnalysisResultSchema.safeParse(result).success).toBe(false)
  })

  it('accepts healthScore at boundaries (0 and 100)', () => {
    expect(AnalysisResultSchema.safeParse({ ...validAnalysisResult(), healthScore: 0 }).success).toBe(true)
    expect(AnalysisResultSchema.safeParse({ ...validAnalysisResult(), healthScore: 100 }).success).toBe(true)
  })

  it('rejects unknown healthRating', () => {
    const result = { ...validAnalysisResult(), healthRating: 'okay' }
    expect(AnalysisResultSchema.safeParse(result).success).toBe(false)
  })

  it('accepts empty riskFlags array', () => {
    const result = { ...validAnalysisResult(), riskFlags: [] }
    expect(AnalysisResultSchema.safeParse(result).success).toBe(true)
  })

  it('rejects invalid risk flag inside riskFlags', () => {
    const result = {
      ...validAnalysisResult(),
      riskFlags: [{ severity: 'extreme', category: 'other', title: 'X', description: 'Y' }],
    }
    expect(AnalysisResultSchema.safeParse(result).success).toBe(false)
  })

  it('accepts documentSpecific with any shape', () => {
    const result = {
      ...validAnalysisResult(),
      documentSpecific: {
        crfBalance: 100000,
        nested: { foo: [1, 2, 3] },
        flag: true,
      },
    }
    expect(AnalysisResultSchema.safeParse(result).success).toBe(true)
  })

  it('rejects result missing required executiveSummary', () => {
    const { executiveSummary: _, ...result } = validAnalysisResult()
    expect(AnalysisResultSchema.safeParse(result).success).toBe(false)
  })

  it('rejects result missing recommendedActions', () => {
    const { recommendedActions: _, ...result } = validAnalysisResult()
    expect(AnalysisResultSchema.safeParse(result).success).toBe(false)
  })

  it('rejects result missing analyzedAt', () => {
    const { analyzedAt: _, ...result } = validAnalysisResult()
    expect(AnalysisResultSchema.safeParse(result).success).toBe(false)
  })

  it('inferred type includes all expected fields', () => {
    // Type-level check: if this compiles, the inferred type is correct
    const result = AnalysisResultSchema.parse(validAnalysisResult())
    expect(typeof result.healthScore).toBe('number')
    expect(typeof result.executiveSummary).toBe('string')
    expect(Array.isArray(result.riskFlags)).toBe(true)
    expect(Array.isArray(result.keyFindings)).toBe(true)
    expect(Array.isArray(result.recommendedActions)).toBe(true)
    expect(typeof result.documentSpecific).toBe('object')
  })
})

// ─── getReplySchema ───────────────────────────────────────────────────────────

describe('getReplySchema', () => {
  const types = ['meeting_minutes', 'financial_statements', 'depreciation_report', 'bylaws_rules'] as const

  it.each(types)('asks for exactly the %s fields the prompt describes', (type) => {
    const { schema } = zodOutputFormat(getReplySchema(type)) as unknown as {
      schema: { properties: { documentSpecific: { properties: object; required: string[] } } }
    }
    const { properties, required } = schema.properties.documentSpecific
    const promptFields = Array.from(getUserPrompt(type).matchAll(/^- (\w+):/gm), (m) => m[1])
    expect(Object.keys(properties).sort()).toEqual(promptFields.sort())
    expect(required.length).toBe(promptFields.length)
  })
})
