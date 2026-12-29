import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import {
  ANALYSIS_MAX_TOKENS,
  ANALYSIS_TIMEOUT_MS,
  CROSS_FILE_MODEL,
  getAnthropicClient,
  logUsage,
  readJsonReply,
} from '@/lib/claude'
import { ACCESS_COOKIE, refusePaidRequest } from '@/lib/access'
import { CompareReplySchema, CompareRequestSchema, formatNotes, resolveIssues } from '@/lib/cross-file'
import { CROSS_FILE_SYSTEM_PROMPT } from '@/lib/prompts'

export const maxDuration = 180

/** Find matters that come up in more than one of a property's documents. */
export async function POST(request: NextRequest) {
  const body = CompareRequestSchema.safeParse(await request.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ message: 'Nothing to compare' }, { status: 400 })
  }
  const refusal = refusePaidRequest(request.cookies.get(ACCESS_COOKIE)?.value)
  if (refusal) return NextResponse.json({ message: refusal.message }, { status: refusal.status })

  try {
    const message = await getAnthropicClient().messages.create(
      {
        model: CROSS_FILE_MODEL,
        max_tokens: ANALYSIS_MAX_TOKENS,
        system: CROSS_FILE_SYSTEM_PROMPT,
        output_config: { effort: 'medium', format: zodOutputFormat(CompareReplySchema) },
        messages: [
          {
            role: 'user',
            content: `${formatNotes(body.data)}\n\nToday's date: ${new Date().toISOString().slice(0, 10)}\nWhich matters come up in more than one document?`,
          },
        ],
      },
      { signal: AbortSignal.timeout(ANALYSIS_TIMEOUT_MS) }
    )
    logUsage('compare files', message)
    const reply = CompareReplySchema.parse(readJsonReply(message))
    return NextResponse.json({ issues: resolveIssues(body.data, reply) })
  } catch (err) {
    console.error('Comparing files failed:', err)
    const timedOut = err instanceof Anthropic.APIUserAbortError
    return NextResponse.json(
      { message: timedOut ? 'Comparing the files timed out.' : 'Could not compare the files.' },
      { status: 502 }
    )
  }
}
