import { describe, it, expect } from 'vitest'
import { extractPdfText, arrayBufferToBase64 } from '../pdf-parser'

/** Build a minimal text PDF: one inner array of lines per page. */
function makePdf(pages: string[][]): Buffer {
  const fontId = 3 + pages.length * 2
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    `<</Type/Pages/Kids[${pages.map((_, i) => `${3 + i * 2} 0 R`).join(' ')}]/Count ${pages.length}>>`,
  ]
  pages.forEach((lines, i) => {
    const content = `BT /F1 10 Tf 50 750 Td ${lines.map((l) => `(${l}) Tj 0 -15 Td`).join(' ')} ET`
    objects.push(
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents ${4 + i * 2} 0 R/Resources<</Font<</F1 ${fontId} 0 R>>>>>>`,
      `<</Length ${content.length}>>stream\n${content}\nendstream`
    )
  })
  objects.push('<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>')

  let pdf = '%PDF-1.4\n'
  const offsets = objects.map((body, i) => {
    const offset = pdf.length
    pdf += `${i + 1} 0 obj${body}endobj\n`
    return offset
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  pdf += `trailer<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(pdf, 'latin1')
}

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
