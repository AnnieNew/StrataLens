import { describe, it, expect, vi } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'
import { batchPages, selectPages } from '../page-selector'

const prose = 'Generic text about how strata corporations are organised. '.repeat(5)
const pages = Array(10).fill(prose)

function clientReturning(...replies: (object | Error)[]) {
  const create = vi.fn()
  for (const reply of replies) {
    if (reply instanceof Error) create.mockRejectedValueOnce(reply)
    else create.mockResolvedValueOnce({ usage: {}, ...reply })
  }
  return { create, client: { messages: { create } } as unknown as Anthropic }
}

function picks(...numbers: number[]) {
  return {
    stop_reason: 'end_turn',
    content: [
      { type: 'thinking', thinking: '' },
      { type: 'text', text: JSON.stringify({ pages: numbers }) },
    ],
  }
}

describe('selectPages', () => {
  it('keeps the picked pages and the first two', async () => {
    const { client } = clientReturning(picks(5, 9))
    expect(await selectPages(client, pages)).toEqual([1, 2, 5, 9])
  })

  it('keeps scanned pages, which the picker never saw', async () => {
    const withScan = pages.with(6, '')
    const { client, create } = clientReturning(picks(5))
    expect(await selectPages(client, withScan)).toEqual([1, 2, 5, 7])
    expect(create.mock.calls[0][0].messages[0].content).not.toContain('<page number="7">')
  })

  it('ignores page numbers that do not exist', async () => {
    const { client } = clientReturning(picks(5, 99))
    expect(await selectPages(client, pages)).toEqual([1, 2, 5])
  })

  it.each([
    ['the request fails', new Error('overloaded')],
    ['the reply is cut off', { ...picks(5), stop_reason: 'max_tokens' }],
    ['nothing is picked', picks()],
  ])('keeps every page when %s', async (_, reply) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { client } = clientReturning(reply)
    expect(await selectPages(client, pages)).toHaveLength(10)
  })
})

describe('batchPages', () => {
  it('splits by size without dropping or reordering pages', () => {
    const batches = batchPages(['aaaa', 'bbbb', 'cccc'], 10)
    expect(batches).toEqual(['aaaa\nbbbb', 'cccc'])
  })
})
