import type Anthropic from '@anthropic-ai/sdk'
import { arrayBufferToBase64, extractPdfSubset } from '@/lib/pdf-parser'
import { tagPage } from '@/lib/page-selector'
import { choosePdfPages, cleanText, hasReadableText } from '@/lib/text-processor'

function pdfBlock(pdf: Buffer): Anthropic.DocumentBlockParam {
  return {
    type: 'document',
    source: { type: 'base64', media_type: 'application/pdf', data: arrayBufferToBase64(pdf) },
  }
}

/** The whole PDF, for scans and files whose text can't be read. */
export function buildNativePdfContent(pdf: Buffer): Anthropic.ContentBlockParam[] {
  return [pdfBlock(pdf)]
}

/**
 * Build the message content for the selected pages (1-indexed): prose as text, and
 * scans and tables as PDF pages. Every page carries its number in the uploaded PDF.
 */
export async function buildPageContent(
  pdf: Buffer,
  pages: string[],
  selected: number[]
): Promise<Anthropic.ContentBlockParam[]> {
  let pdfPages = choosePdfPages(pages, selected)

  // Nothing would go as text, so skip rebuilding the file
  if (pdfPages.length === pages.length) return buildNativePdfContent(pdf)

  let attachment: Buffer | null = null
  if (pdfPages.length > 0) {
    try {
      attachment = await extractPdfSubset(pdf, pdfPages)
    } catch (err) {
      console.error('Could not copy pages out of the PDF:', err)
      // Without readable text these pages exist only in the PDF, so send all of it
      if (pdfPages.some((n) => !hasReadableText(pages[n - 1]))) return buildNativePdfContent(pdf)
      pdfPages = []
    }
  }

  const attachmentIndex = new Map(pdfPages.map((n, i) => [n, i + 1]))
  const text = selected
    .map((n) => {
      const index = attachmentIndex.get(n)
      return tagPage(n, index ? `[See page ${index} of the attached PDF]` : cleanText(pages[n - 1]))
    })
    .join('\n')

  const intro = attachment
    ? 'Document pages follow. Scanned pages and tables are in the attached PDF instead; cite them by the page number in their <page> tag, not by their position in the attachment.'
    : 'Document pages follow.'

  return [
    ...(attachment ? [pdfBlock(attachment)] : []),
    { type: 'text', text: `${intro}\n\n${text}` },
  ]
}
