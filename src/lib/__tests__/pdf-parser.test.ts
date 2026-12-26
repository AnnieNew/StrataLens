import { describe, it, expect } from 'vitest'
import { extractPdfPages, extractPdfSubset, extractPdfText, arrayBufferToBase64 } from '../pdf-parser'
import { makePdf } from './make-pdf'

describe('extractPdfText', () => {
  const pages = [['Depreciation Report', 'Roof replacement'], ['Funding model']]

  it('extracts text from a Node Buffer, keeping line breaks', async () => {
    const text = await extractPdfText(makePdf(pages))
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
    expect(lines).toEqual(['Depreciation Report', 'Roof replacement', 'Funding model'])
  })

  it('leaves the source bytes intact for base64 encoding', async () => {
    const arrayBuffer = Uint8Array.from(makePdf(pages)).buffer
    const buffer = Buffer.from(arrayBuffer)
    const before = arrayBufferToBase64(buffer)
    await extractPdfText(buffer)
    await extractPdfText(arrayBuffer)
    expect(arrayBufferToBase64(buffer)).toBe(before)
  })
})

describe('extractPdfSubset', () => {
  it('keeps only the requested pages, in order', async () => {
    const pdf = makePdf([['One'], ['Two'], ['Three'], ['Four']])
    const subset = await extractPdfSubset(pdf, [2, 4])
    expect((await extractPdfPages(subset)).map((t) => t.trim())).toEqual(['Two', 'Four'])
  })
})
