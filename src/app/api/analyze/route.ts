import { NextRequest, NextResponse } from 'next/server'
import { getAnthropicClient, CLAUDE_MODEL, MAX_TOKENS, PDF_NATIVE_PAGE_THRESHOLD } from '@/lib/claude'
import { getSystemPrompt, getUserPrompt } from '@/lib/prompts'
import { extractPdfText, arrayBufferToBase64 } from '@/lib/pdf-parser'
import { preprocessText } from '@/lib/text-processor'
import { classifyDocument } from '@/lib/document-classifier'

export const maxDuration = 120 // 2 minutes

function sendEvent(
  controller: ReadableStreamDefaultController,
  encoder: TextEncoder,
  data: object
) {
  controller.enqueue(encoder.encode(JSON.stringify(data) + '\n'))
}

export async function POST(request: NextRequest) {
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

        // Convert to Node.js Buffer immediately — ArrayBuffer from file.arrayBuffer()
        // can be detached by unpdf's internal transfer, making it unusable for base64 encoding later.
        // Buffer.from() copies the bytes, so it's safe to reuse across both paths.
        const buffer = Buffer.from(await file.arrayBuffer())

        // Extract text for classification + analysis path decision
        let useNativePdf = true
        let extractedText = ''
        let textWasFiltered = false
        let rawText = ''

        try {
          sendEvent(controller, encoder, { type: 'progress', message: 'Extracting text...' })
          rawText = await extractPdfText(buffer)

          if (rawText.length < 500) {
            useNativePdf = true
          } else {
            const estimatedPages = Math.ceil(rawText.length / 2000)
            useNativePdf = estimatedPages <= PDF_NATIVE_PAGE_THRESHOLD

            if (!useNativePdf) {
              sendEvent(controller, encoder, { type: 'progress', message: 'Pre-processing text...' })
              const processed = preprocessText(rawText, 'meeting_minutes') // placeholder; will be replaced after classification
              extractedText = processed.text
              textWasFiltered = processed.wasFiltered
            }
          }
        } catch {
          useNativePdf = true
        }

        // Classify document type from filename + text sample
        sendEvent(controller, encoder, { type: 'progress', message: 'Detecting document type...' })
        const textSample = (rawText || extractedText).slice(0, 3000)
        const { documentType, confidence } = classifyDocument(file.name, textSample)
        sendEvent(controller, encoder, { type: 'classified', documentType, confidence })

        // Re-run pre-processing with the correct document type if we used text extraction
        if (!useNativePdf && rawText.length >= 500) {
          const processed = preprocessText(rawText, documentType)
          extractedText = processed.text
          textWasFiltered = processed.wasFiltered
        }

        sendEvent(controller, encoder, {
          type: 'progress',
          message: useNativePdf
            ? 'Sending to Claude (native PDF)...'
            : textWasFiltered
            ? 'Sending to Claude (filtered text)...'
            : 'Sending to Claude (full text)...',
        })

        const anthropic = getAnthropicClient()
        const systemPrompt = getSystemPrompt()
        const userPrompt = getUserPrompt(documentType)

        const filteringNote = textWasFiltered
          ? '\nNote: This document was large. Sections irrelevant to this document type were omitted and replaced with [...] markers. The full document content is preserved for all sections relevant to the analysis.\n'
          : ''

        const contextNote = `\nProperty context: ${propertyName}\nDocument filename: ${file.name}${filteringNote}\n\nNow analyze the document and return JSON:\n`

        let messageContent: Parameters<typeof anthropic.messages.create>[0]['messages'][0]['content']

        if (useNativePdf) {
          const base64Pdf = arrayBufferToBase64(buffer)
          messageContent = [
            {
              type: 'document' as const,
              source: {
                type: 'base64' as const,
                media_type: 'application/pdf' as const,
                data: base64Pdf,
              },
            },
            {
              type: 'text' as const,
              text: userPrompt + contextNote,
            },
          ]
        } else {
          messageContent = [
            {
              type: 'text' as const,
              text: `Document text content:\n\n${extractedText}\n\n---\n\n${userPrompt}${contextNote}`,
            },
          ]
        }

        sendEvent(controller, encoder, { type: 'progress', message: 'Running AI analysis...' })

        const response = await anthropic.messages.create(
          {
            model: CLAUDE_MODEL,
            max_tokens: MAX_TOKENS,
            system: systemPrompt,
            messages: [
              {
                role: 'user',
                content: messageContent,
              },
            ],
          },
          { signal: AbortSignal.timeout(80_000) } // 80s — inside the 90s client timeout
        )

        const content = response.content[0]
        if (content.type !== 'text') {
          throw new Error('Unexpected response type from Claude')
        }

        // Parse the JSON response
        let analysisResult: unknown
        try {
          // Claude may wrap JSON in markdown code blocks — strip them
          const rawText = content.text
            .replace(/^```json\s*/i, '')
            .replace(/^```\s*/i, '')
            .replace(/\s*```$/, '')
            .trim()
          analysisResult = JSON.parse(rawText)
        } catch {
          throw new Error('Failed to parse AI response as JSON')
        }

        // Add timestamp if missing
        if (analysisResult && typeof analysisResult === 'object' && !('analyzedAt' in analysisResult)) {
          (analysisResult as Record<string, unknown>).analyzedAt = new Date().toISOString()
        }

        sendEvent(controller, encoder, { type: 'complete', result: analysisResult })
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Analysis failed'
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
