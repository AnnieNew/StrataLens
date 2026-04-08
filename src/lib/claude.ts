import Anthropic from '@anthropic-ai/sdk'

let client: Anthropic | null = null

export function getAnthropicClient(): Anthropic {
  if (!client) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY environment variable is not set')
    }
    client = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    })
  }
  return client
}

export const CLAUDE_MODEL = 'claude-sonnet-4-6'
export const MAX_TOKENS = 4096
// Pages threshold for choosing native PDF vs text extraction
export const PDF_NATIVE_PAGE_THRESHOLD = 20
