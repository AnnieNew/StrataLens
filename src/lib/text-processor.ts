/**
 * Decides how each page of an extracted PDF should reach Claude: as text (cheap)
 * or as an original PDF page (keeps layout and images, but costs several times more).
 */

// Pages with fewer visible characters than this are treated as scans or images
const MIN_TEXT_CHARS = 100

const READABLE_CHAR = new RegExp('[\\p{L}\\p{N}\\p{P}\\p{Sc}]', 'gu')

// Signs that a page is a table, whose columns are lost in extracted text
const MIN_AMOUNTS_FOR_TABLE = 10
const MIN_NUMERIC_ROWS_FOR_TABLE = 5

// Beyond this many table pages, the ones with the fewest numbers go as text
const MAX_TABLE_PAGES_AS_PDF = 20

/**
 * Remove common PDF extraction artifacts:
 * - Page number lines ("Page 1 of 45", "- 3 -")
 * - Excessive blank lines (collapse to max 2)
 * - Multiple spaces/tabs
 *
 * Lone numbers are kept: extracted tables often put each cell on its own line.
 */
export function cleanText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/^[ \t]*(page\s+\d+(\s+of\s+\d+)?|-\s*\d+\s*-)[ \t]*$/gim, '')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{3,}/g, '  ')
    .trim()
}

/** False for scans, images, and fonts that extract as gibberish. */
export function hasReadableText(pageText: string): boolean {
  const visible = pageText.replace(/\s/g, '')
  if (visible.length < MIN_TEXT_CHARS) return false
  const readable = visible.match(READABLE_CHAR)?.length ?? 0
  return readable / visible.length > 0.8
}

function countAmounts(pageText: string): number {
  return pageText.match(/\$\s?\d[\d,]*|\d{1,3}(?:,\d{3})+/g)?.length ?? 0
}

export function looksLikeTable(pageText: string): boolean {
  if (countAmounts(pageText) >= MIN_AMOUNTS_FOR_TABLE) return true
  const numericRows = pageText
    .split('\n')
    .filter((line) => (line.match(/(?<!\S)[$(]*\d[\d,.]*[)%]*(?!\S)/g)?.length ?? 0) >= 3)
  return numericRows.length >= MIN_NUMERIC_ROWS_FOR_TABLE
}

/**
 * Of the selected pages (1-indexed), return those that should go as PDF pages:
 * every page without readable text, and table pages up to the limit.
 */
export function choosePdfPages(pages: string[], selected: number[]): number[] {
  const unreadable = selected.filter((n) => !hasReadableText(pages[n - 1]))
  const tables = selected
    .filter((n) => hasReadableText(pages[n - 1]) && looksLikeTable(pages[n - 1]))
    .sort((a, b) => countAmounts(pages[b - 1]) - countAmounts(pages[a - 1]))
    .slice(0, MAX_TABLE_PAGES_AS_PDF)
  return [...unreadable, ...tables].sort((a, b) => a - b)
}
