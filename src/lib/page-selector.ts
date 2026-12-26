import type Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { z } from 'zod'
import {
  PAGE_PICKER_MAX_TOKENS,
  PAGE_PICKER_MODEL,
  PAGE_PICKER_TIMEOUT_MS,
  logUsage,
  readJsonReply,
} from '@/lib/claude'
import { PAGE_PICKER_SYSTEM_PROMPT } from '@/lib/prompts'
import { hasReadableText } from '@/lib/text-processor'

// Documents shorter than this (roughly 40 pages) are analyzed in full
export const LONG_DOCUMENT_CHARS = 80_000

// Keeps each request under 100k tokens, above which Haiku costs five times as much
const MAX_CHARS_PER_REQUEST = 240_000

// The date, parties and purpose are usually here
const ALWAYS_KEEP_FIRST_PAGES = 2

const PickedPagesSchema = z.object({ pages: z.array(z.number()) })

export function allPages(pages: string[]): number[] {
  return pages.map((_, i) => i + 1)
}

/** Wrap a page's text so that Claude can cite it by its number in the PDF. */
export function tagPage(pageNumber: number, content: string): string {
  return `<page number="${pageNumber}">\n${content}\n</page>`
}

/** Group tagged pages into requests of at most maxChars each. */
export function batchPages(taggedPages: string[], maxChars = MAX_CHARS_PER_REQUEST): string[] {
  const batches: string[] = []
  for (const page of taggedPages) {
    const last = batches.length - 1
    if (last >= 0 && batches[last].length + page.length < maxChars) batches[last] += `\n${page}`
    else batches.push(page)
  }
  return batches
}

/**
 * Ask Haiku which pages of a long document matter. It only returns page numbers, so
 * the analysis still reads the original wording.
 *
 * Pages it can't judge (scans) are always kept. If the request fails, every page is
 * kept: that costs more but can't lose anything.
 */
export async function selectPages(anthropic: Anthropic, pages: string[]): Promise<number[]> {
  const readable = allPages(pages).filter((n) => hasReadableText(pages[n - 1]))
  const batches = batchPages(readable.map((n) => tagPage(n, pages[n - 1])))
  const signal = AbortSignal.timeout(PAGE_PICKER_TIMEOUT_MS)

  try {
    const picks = await Promise.all(
      batches.map(async (batch) => {
        const message = await anthropic.messages.create(
          {
            model: PAGE_PICKER_MODEL,
            max_tokens: PAGE_PICKER_MAX_TOKENS,
            system: PAGE_PICKER_SYSTEM_PROMPT,
            output_config: { effort: 'low', format: zodOutputFormat(PickedPagesSchema) },
            messages: [{ role: 'user', content: `${batch}\n\nWhich pages does the analyst need?` }],
          },
          { signal }
        )
        logUsage('pick pages', message)
        return PickedPagesSchema.parse(readJsonReply(message)).pages
      })
    )

    const picked = new Set(picks.flat())
    // Nothing relevant in a long strata document is more likely a mistake than true
    if (!readable.some((n) => picked.has(n))) return allPages(pages)

    const readableSet = new Set(readable)
    return allPages(pages).filter(
      (n) => n <= ALWAYS_KEEP_FIRST_PAGES || picked.has(n) || !readableSet.has(n)
    )
  } catch (err) {
    console.error('Choosing pages failed, analyzing the whole document:', err)
    return allPages(pages)
  }
}
