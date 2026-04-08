import { describe, it, expect } from 'vitest'
import { cleanText, extractRelevantSections, preprocessText } from '../text-processor'

describe('cleanText', () => {
  it('removes standalone page number lines', () => {
    const input = 'Section 1\nPage 1 of 45\nContent here'
    const result = cleanText(input)
    expect(result).not.toMatch(/Page 1 of 45/)
    expect(result).toContain('Content here')
  })

  it('removes dash-wrapped page numbers', () => {
    const input = 'Some text\n- 3 -\nMore text'
    const result = cleanText(input)
    expect(result).not.toMatch(/- 3 -/)
    expect(result).toContain('More text')
  })

  it('removes lone digit lines', () => {
    const input = 'Paragraph one\n42\nParagraph two'
    const result = cleanText(input)
    expect(result).not.toMatch(/^42$/m)
    expect(result).toContain('Paragraph two')
  })

  it('collapses 3+ consecutive blank lines to 2', () => {
    const input = 'A\n\n\n\n\nB'
    const result = cleanText(input)
    expect(result).toBe('A\n\nB')
  })

  it('collapses runs of 3+ spaces/tabs', () => {
    const input = 'Column1   \t   Column2'
    const result = cleanText(input)
    expect(result.includes('   ')).toBe(false)
  })

  it('normalises CRLF to LF', () => {
    const input = 'Line1\r\nLine2\r\nLine3'
    const result = cleanText(input)
    expect(result).not.toContain('\r')
    expect(result).toContain('Line1\nLine2')
  })

  it('preserves actual content lines', () => {
    const input = 'The contingency reserve fund balance is $245,000.'
    expect(cleanText(input)).toContain('contingency reserve fund balance')
  })

  it('trims leading and trailing whitespace', () => {
    const input = '   \n\nContent\n\n   '
    expect(cleanText(input)).toBe('Content')
  })
})

describe('extractRelevantSections', () => {
  // Build a text string that is definitely over the default cap
  function makeLargeDoc(relevantContent: string): string {
    const filler = 'This line contains no relevant keywords and is pure filler content for padding.\n'
    const padding = filler.repeat(600) // ~50k chars of filler
    return `STRATA PLAN BCS 1234\nDocument Header Line\n${padding}${relevantContent}\n${padding}`
  }

  it('returns text unchanged when under the char limit', () => {
    const short = 'Short document content under the limit.'
    const { text, wasFiltered } = extractRelevantSections(short, 'financial_statements')
    expect(text).toBe(short)
    expect(wasFiltered).toBe(false)
  })

  it('flags wasFiltered=true when document exceeds limit', () => {
    const large = makeLargeDoc('contingency reserve fund balance $245,000')
    const { wasFiltered } = extractRelevantSections(large, 'financial_statements')
    expect(wasFiltered).toBe(true)
  })

  it('preserves document header lines', () => {
    const large = makeLargeDoc('special levy approved')
    const { text } = extractRelevantSections(large, 'meeting_minutes')
    expect(text).toContain('STRATA PLAN BCS 1234')
  })

  it('keeps lines near a keyword match', () => {
    const large = makeLargeDoc('The contingency reserve fund is underfunded.')
    const { text } = extractRelevantSections(large, 'financial_statements')
    expect(text).toContain('contingency reserve fund')
  })

  it('inserts [...] markers for omitted sections', () => {
    const large = makeLargeDoc('depreciation report fully funded shortfall')
    const { text } = extractRelevantSections(large, 'depreciation_report')
    expect(text).toContain('[...]')
  })

  it('hard-truncates output to maxChars', () => {
    const large = makeLargeDoc('bylaw rental restriction pet policy')
    const { text } = extractRelevantSections(large, 'bylaws_rules', 1000)
    expect(text.length).toBeLessThanOrEqual(1100) // some slack for truncation message
  })

  it('includes lines within context window of keyword', () => {
    const contextLine = 'THIS LINE IS NEAR THE KEYWORD'
    const filler = 'filler\n'.repeat(600)
    const doc = `Header\n${filler}${contextLine}\nreserve fund study result\n${filler}`
    const { text } = extractRelevantSections(doc, 'depreciation_report')
    expect(text).toContain(contextLine)
  })

  it('picks correct keywords per document type', () => {
    const largeDoc = makeLargeDoc('litigation lawsuit legal action pending')
    const { text: minutesText } = extractRelevantSections(largeDoc, 'meeting_minutes')
    const { text: financialText } = extractRelevantSections(largeDoc, 'financial_statements')
    // meeting_minutes keywords include litigation; financial_statements do not
    expect(minutesText).toContain('litigation')
    // financial version may or may not include it — just verify it doesn't crash
    expect(typeof financialText).toBe('string')
  })
})

describe('preprocessText', () => {
  it('returns cleaned and possibly filtered text', () => {
    const input = 'Page 1 of 10\nContingency reserve fund balance: $100,000\nPage 2 of 10'
    const { text } = preprocessText(input, 'financial_statements')
    expect(text).toContain('Contingency reserve fund balance')
    expect(text).not.toMatch(/Page \d+ of \d+/)
  })

  it('does not throw for any document type', () => {
    const types = ['meeting_minutes', 'financial_statements', 'depreciation_report', 'bylaws_rules'] as const
    for (const type of types) {
      expect(() => preprocessText('some content', type)).not.toThrow()
    }
  })
})
