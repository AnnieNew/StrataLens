import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import {
  ANALYSIS_MAX_TOKENS,
  ANALYSIS_MODEL,
  ANALYSIS_TIMEOUT_MS,
  getAnthropicClient,
  logUsage,
  readJsonReply,
} from '@/lib/claude'
import { ACCESS_COOKIE, refusePaidRequest } from '@/lib/access'
import { getReplySchema } from '@/lib/analysis-schema'
import { buildNativePdfContent, buildPageContent } from '@/lib/document-content'
import { classifyDocument } from '@/lib/document-classifier'
import { LONG_DOCUMENT_CHARS, allPages, selectPages } from '@/lib/page-selector'
import { extractPdfPages } from '@/lib/pdf-parser'
import { getSystemPrompt, getUserPrompt } from '@/lib/prompts'
import { formatPageList } from '@/lib/utils'
import { AnalysisResult } from '@/types'

export const maxDuration = 180 // 3 minutes

function sendEvent(
  controller: ReadableStreamDefaultController,
  encoder: TextEncoder,
  data: object
) {
  controller.enqueue(encoder.encode(JSON.stringify(data) + '\n'))
}

export async function POST(request: NextRequest) {
  const refusal = refusePaidRequest(request.cookies.get(ACCESS_COOKIE)?.value)
  if (refusal) return new NextResponse(refusal.message, { status: refusal.status })

  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const formData = await request.formData()
        const file = formData.get('file') as File | null
        const propertyName = (formData.get('propertyName') as string) || 'this property'

        if (!file) {
          sendEvent(controller, encoder, { type: 'error', message: 'Missing file' })
          controller.close()
          return
        }

        sendEvent(controller, encoder, { type: 'progress', message: 'Reading PDF...' })

        // Reused for text extraction and base64 encoding; extractPdfPages works on its own copy.
        const buffer = Buffer.from(await file.arrayBuffer())

        sendEvent(controller, encoder, { type: 'progress', message: 'Extracting text...' })
        let pages: string[] = []
        try {
          pages = await extractPdfPages(buffer)
        } catch (err) {
          console.error('PDF text extraction failed, falling back to native PDF:', err)
        }
        const rawText = pages.join('\n')

        // Classify document type from filename + text sample
        sendEvent(controller, encoder, { type: 'progress', message: 'Detecting document type...' })
        const { documentType, confidence } = classifyDocument(file.name, rawText.slice(0, 3000))
        sendEvent(controller, encoder, { type: 'classified', documentType, confidence })

        const anthropic = getAnthropicClient()

        let selected = allPages(pages)
        if (rawText.length > LONG_DOCUMENT_CHARS) {
          sendEvent(controller, encoder, { type: 'progress', message: 'Finding the relevant pages...' })
          selected = await selectPages(anthropic, pages)
        }
        const selectedSet = new Set(selected)
        const omittedPages = allPages(pages).filter((n) => !selectedSet.has(n))

        const documentContent =
          pages.length > 0
            ? await buildPageContent(buffer, pages, selected)
            : buildNativePdfContent(buffer)

        const omittedNote =
          omittedPages.length > 0
            ? `\nNote: this is a ${pages.length}-page document. Pages ${formatPageList(omittedPages)} looked irrelevant and were left out. Do not treat their absence as a problem with the document.`
            : ''

        const contextNote = `\n\nToday's date: ${new Date().toISOString().slice(0, 10)}\nProperty context: ${propertyName}\nDocument filename: ${file.name}${omittedNote}`

        sendEvent(controller, encoder, { type: 'progress', message: 'Running AI analysis...' })

        const replySchema = getReplySchema(documentType)
        const response = await anthropic.messages.create(
          {
            model: ANALYSIS_MODEL,
            max_tokens: ANALYSIS_MAX_TOKENS,
            system: getSystemPrompt(),
            output_config: { effort: 'medium', format: zodOutputFormat(replySchema) },
            messages: [
              {
                role: 'user',
                content: [
                  ...documentContent,
                  { type: 'text', text: getUserPrompt(documentType) + contextNote },
                ],
              },
            ],
          },
          { signal: AbortSignal.timeout(ANALYSIS_TIMEOUT_MS) }
        )
        logUsage('analyze', response)

        const reply = replySchema.safeParse(readJsonReply(response))
        if (!reply.success) {
          console.error('Reply did not match the schema:', reply.error)
          throw new Error('AI returned an unexpected response format. Please try again.')
        }
        const analysisResult: AnalysisResult = {
          ...reply.data,
          analyzedAt: new Date().toISOString(),
          ...(omittedPages.length > 0 && { omittedPages }),
        }

        sendEvent(controller, encoder, { type: 'complete', result: analysisResult })
      } catch (err) {
        const message =
          err instanceof Anthropic.APIUserAbortError
            ? 'Analysis timed out. Please try again.'
            : err instanceof Error
            ? err.message
            : 'Analysis failed'
        sendEvent(controller, encoder, { type: 'error', message })
      } finally {
        controller.close()
      }
    },
  })

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Transfer-Encoding': 'chunked',
      'Cache-Control': 'no-cache',
    },
  })
}
