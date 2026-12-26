import { describe, it, expect, vi } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'
import { buildPageContent } from '../document-content'
import { extractPdfPages } from '../pdf-parser'
import { makePdf } from './make-pdf'

const prose = Array(5).fill('Council discussed the leaking roof with the manager.')
const table = Array(12).fill('Insurance 12,400 13,100')

async function build(source: string[][], selected: number[]) {
  const pdf = makePdf(source)
  return { pdf, content: await buildPageContent(pdf, await extractPdfPages(pdf), selected) }
}

function textOf(content: Anthropic.ContentBlockParam[]) {
  return content.map((b) => (b.type === 'text' ? b.text : '')).join('')
}

describe('buildPageContent', () => {
  it('sends prose as text only, tagged with page numbers', async () => {
    const { content } = await build([prose, prose, prose], [1, 3])
    expect(content.map((b) => b.type)).toEqual(['text'])
    expect(textOf(content)).toContain('<page number="3">\nCouncil discussed')
    expect(textOf(content)).not.toContain('<page number="2">')
  })

  it('attaches scans and tables as PDF pages and points to them by position', async () => {
    const { content } = await build([prose, [], prose, table], [1, 2, 4])
    expect(content.map((b) => b.type)).toEqual(['document', 'text'])
    expect(textOf(content)).toContain('<page number="2">\n[See page 1 of the attached PDF]')
    expect(textOf(content)).toContain('<page number="4">\n[See page 2 of the attached PDF]')
    const { data } = (content[0] as { source: { data: string } }).source
    const attached = await extractPdfPages(Buffer.from(data, 'base64'))
    expect(attached).toHaveLength(2)
    expect(attached[1]).toContain('12,400')
  })

  it('sends the original file when every page is a scan', async () => {
    const { pdf, content } = await build([[], []], [1, 2])
    expect(content).toHaveLength(1)
    expect((content[0] as { source: { data: string } }).source.data).toBe(pdf.toString('base64'))
  })

  it('falls back safely when pages cannot be copied out', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = Buffer.from('not a pdf')
    const tableText = table.join('\n')
    const proseText = prose.join('\n')
    const asText = await buildPageContent(broken, [proseText, tableText], [1, 2])
    expect(textOf(asText)).toContain('12,400')
    const whole = await buildPageContent(broken, [proseText, ''], [1, 2])
    expect(whole.map((b) => b.type)).toEqual(['document'])
  })
})
