/**
 * Classifies a strata document type from its filename and a text sample.
 *
 * Uses keyword scoring — fast, free, and accurate for standard strata docs.
 * Falls back to 'meeting_minutes' if the document is ambiguous (rare in practice).
 */

import { DocumentType } from '@/types'

const KEYWORDS: Record<DocumentType, string[]> = {
  meeting_minutes: [
    'meeting minutes', 'minutes of', 'annual general meeting', 'agm', 'sgm',
    'special general meeting', 'council meeting', 'strata council',
    'in attendance', 'motion', 'seconded', 'carried', 'quorum',
    'called to order', 'adjournment', 'new business', 'old business',
  ],
  financial_statements: [
    'financial statement', 'financial statements', 'balance sheet',
    'income statement', 'statement of financial', 'operating fund',
    'contingency reserve fund', 'budget', 'fiscal year', 'audited',
    'revenue', 'expenditure', 'trial balance', 'strata fee', 'arrears',
    'statement of operations',
  ],
  depreciation_report: [
    'depreciation report', 'reserve fund study', 'reserve fund analysis',
    'fully funded', 'capital expenditure', 'remaining useful life',
    'component inventory', 'funding model', 'replacement cost',
    'benchmark funding', 'threshold funding', 'cash flow',
  ],
  bylaws_rules: [
    'bylaw', 'by-law', 'bylaws', 'strata bylaw', 'rules and regulations',
    'schedule of rules', 'rental restriction', 'pet policy',
    'noise restriction', 'schedule b', 'schedule c',
    'strata property act', 'fines', 'penalties',
  ],
}

/**
 * Score a text blob against all document types.
 * Returns a record of type → score.
 */
function scoreText(text: string): Record<DocumentType, number> {
  const lower = text.toLowerCase()
  const scores: Record<DocumentType, number> = {
    meeting_minutes: 0,
    financial_statements: 0,
    depreciation_report: 0,
    bylaws_rules: 0,
  }
  for (const [type, keywords] of Object.entries(KEYWORDS) as [DocumentType, string[]][]) {
    for (const kw of keywords) {
      // Count occurrences (capped at 3 per keyword to avoid runaway scores)
      let idx = 0
      let hits = 0
      while (hits < 3 && (idx = lower.indexOf(kw, idx)) !== -1) {
        scores[type]++
        hits++
        idx += kw.length
      }
    }
  }
  return scores
}

/**
 * Classify a document from its filename and an optional text sample
 * (first ~3000 characters is enough).
 *
 * Returns the detected DocumentType and a confidence level.
 */
export function classifyDocument(
  filename: string,
  textSample = ''
): { documentType: DocumentType; confidence: 'high' | 'medium' | 'low' } {
  // Combine filename (weighted 3×) + text sample for scoring
  const combined = `${filename} ${filename} ${filename} ${textSample}`
  const scores = scoreText(combined)

  const entries = Object.entries(scores) as [DocumentType, number][]
  entries.sort((a, b) => b[1] - a[1])

  const [best, second] = entries
  const topScore = best[1]
  const runnerUp = second?.[1] ?? 0

  if (topScore === 0) {
    return { documentType: 'meeting_minutes', confidence: 'low' }
  }

  // High confidence: top score is at least 3 and clearly ahead of the runner-up
  const margin = topScore - runnerUp
  const confidence =
    margin >= 4 && topScore >= 4 ? 'high'
    : margin >= 2 || topScore >= 3 ? 'medium'
    : 'low'

  return { documentType: best[0], confidence }
}
