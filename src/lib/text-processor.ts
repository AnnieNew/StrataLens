/**
 * Pre-processing for extracted PDF text before sending to Claude.
 *
 * Goals:
 * 1. Clean: remove noise (page numbers, repeated headers, excess whitespace)
 * 2. Focus: extract windows of text around document-type-relevant keywords
 * 3. Cap: hard limit on characters to control token usage and latency
 */

import { DocumentType } from '@/types'

// ~20k tokens worth of text — leaves ample room for system prompt + JSON response
const MAX_TEXT_CHARS = 80_000

// Lines within this many lines of a keyword match are included
const CONTEXT_WINDOW_LINES = 10

// Always include this many lines from the document start (date, parties, intro)
const HEADER_LINES = 80

const RELEVANCE_KEYWORDS: Record<DocumentType, string[]> = {
  meeting_minutes: [
    'special levy', 'litigation', 'lawsuit', 'legal action', 'deferred',
    'maintenance', 'repair', 'bylaw', 'amendment', 'quorum', 'motion',
    'resolution', 'vote', 'arrears', 'insurance claim', 'dispute',
    'complaint', 'deficiency', 'engineer', 'building envelope',
  ],
  financial_statements: [
    'contingency reserve', 'crf', 'operating fund', 'special levy',
    'arrears', 'deficit', 'surplus', 'insurance', 'budget', 'strata fee',
    'balance', 'shortfall', 'revenue', 'expenditure', 'expense',
    'receivable', 'payable', 'audit',
  ],
  depreciation_report: [
    'fully funded', 'shortfall', 'contingency reserve', 'crf',
    'expenditure', 'replacement', 'major repair', 'roof', 'elevator',
    'envelope', 'plumbing', 'mechanical', 'electrical', 'critical',
    'poor condition', 'fair condition', 'recommended contribution',
    'deficit', 'component', 'useful life', 'remaining life',
  ],
  bylaws_rules: [
    'rental', 'airbnb', 'short-term', 'short term', 'vacation rental',
    'pet', 'dog', 'cat', 'animal', 'age restriction', '55+', 'senior',
    'renovation', 'alteration', 'approval required', 'fine', 'penalty',
    'parking', 'storage', 'prohibited', 'bylaw', 'rule',
  ],
}

/**
 * Remove common PDF extraction artifacts:
 * - Page number lines ("Page 1 of 45", "- 3 -", lone digits)
 * - Excessive blank lines (collapse to max 2)
 * - Multiple spaces/tabs
 */
export function cleanText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    // Strip page number lines (whole line is just "Page N of M", "- N -", or a lone number)
    .replace(/^[ \t]*(page\s+\d+(\s+of\s+\d+)?|-\s*\d+\s*-|\d{1,4})[ \t]*$/gim, '')
    // Collapse 3+ consecutive blank lines to 2
    .replace(/\n{3,}/g, '\n\n')
    // Collapse runs of spaces/tabs to at most 2 spaces
    .replace(/[ \t]{3,}/g, '  ')
    .trim()
}

/**
 * For large documents, score each line by relevance to the document type
 * and return only windows of text around high-scoring lines.
 * Always preserves the document header and inserts [...] markers for gaps.
 */
export function extractRelevantSections(
  text: string,
  documentType: DocumentType,
  maxChars = MAX_TEXT_CHARS
): { text: string; wasFiltered: boolean } {
  if (text.length <= maxChars) {
    return { text, wasFiltered: false }
  }

  const keywords = RELEVANCE_KEYWORDS[documentType]
  const lines = text.split('\n')

  // Score each line
  const scores = lines.map((line) => {
    const lower = line.toLowerCase()
    let score = 0
    for (const kw of keywords) {
      if (lower.includes(kw)) score += 10
    }
    // Boost short ALL-CAPS lines — likely section headings
    const trimmed = line.trim()
    if (trimmed.length > 3 && trimmed.length < 80 && trimmed === trimmed.toUpperCase()) {
      score += 4
    }
    return score
  })

  // Build the set of lines to include
  const included = new Set<number>()

  // Always keep the header
  for (let i = 0; i < Math.min(HEADER_LINES, lines.length); i++) {
    included.add(i)
  }

  // Keep windows around high-scoring lines
  for (let i = 0; i < scores.length; i++) {
    if (scores[i] > 0) {
      const start = Math.max(0, i - CONTEXT_WINDOW_LINES)
      const end = Math.min(lines.length - 1, i + CONTEXT_WINDOW_LINES)
      for (let j = start; j <= end; j++) included.add(j)
    }
  }

  const sortedIndices = Array.from(included).sort((a, b) => a - b)
  const parts: string[] = []
  let prev = -1

  for (const idx of sortedIndices) {
    if (prev !== -1 && idx > prev + 1) parts.push('[...]')
    parts.push(lines[idx])
    prev = idx
  }

  let filtered = parts.join('\n')

  // Hard truncate if still over the limit
  if (filtered.length > maxChars) {
    filtered = filtered.slice(0, maxChars) + '\n\n[Document truncated — remaining pages omitted]'
  }

  return { text: filtered, wasFiltered: true }
}

/**
 * Full pre-processing pipeline: clean then focus.
 * Returns the processed text and whether any sections were filtered out.
 */
export function preprocessText(
  rawText: string,
  documentType: DocumentType
): { text: string; wasFiltered: boolean } {
  const cleaned = cleanText(rawText)
  return extractRelevantSections(cleaned, documentType)
}
