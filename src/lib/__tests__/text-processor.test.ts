import { describe, it, expect } from 'vitest'
import { choosePdfPages, cleanText, hasReadableText, looksLikeTable } from '../text-processor'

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

  it('keeps lone numbers, which are often table cells', () => {
    expect(cleanText('Roof\n2027\n450')).toBe('Roof\n2027\n450')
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

const prose = 'The council discussed the leaking roof and asked the manager for quotes. '.repeat(5)
const amounts = 'Insurance 12,400 13,100\n'.repeat(6)
const table = prose + amounts

describe('hasReadableText', () => {
  it('accepts prose', () => {
    expect(hasReadableText(prose)).toBe(true)
  })

  it('rejects scans with little or no text', () => {
    expect(hasReadableText('')).toBe(false)
    expect(hasReadableText('Scanned by CamScanner')).toBe(false)
  })

  it('rejects fonts that extract as gibberish', () => {
    expect(hasReadableText('\uE001\uE002\uFFFD'.repeat(100))).toBe(false)
  })
})

describe('looksLikeTable', () => {
  it('detects pages full of dollar amounts', () => {
    expect(looksLikeTable(table)).toBe(true)
  })

  it('detects rows of plain numbers', () => {
    expect(looksLikeTable('2025 410 38 12.5\n'.repeat(5))).toBe(true)
  })

  it('leaves prose with a few amounts and numbered bylaws as text', () => {
    expect(looksLikeTable(`${prose} A levy of $450,000 was approved, $4,100 per unit.`)).toBe(false)
    expect(looksLikeTable('12.01 An owner must not keep more than 2 pets.\n'.repeat(20))).toBe(false)
  })
})

describe('choosePdfPages', () => {
  it('picks scans and tables from the selected pages only', () => {
    const pages = [prose, '', table, prose, '', table]
    expect(choosePdfPages(pages, [1, 2, 3, 4])).toEqual([2, 3])
  })

  it('caps table pages but never drops a scan', () => {
    const pages = [...Array(30).fill(table), ...Array(30).fill('')]
    const chosen = choosePdfPages(pages, pages.map((_, i) => i + 1))
    expect(chosen.filter((n) => n <= 30)).toHaveLength(20)
    expect(chosen.filter((n) => n > 30)).toHaveLength(30)
  })
})
