import Anthropic from '@anthropic-ai/sdk'

let client: Anthropic | null = null

export function getAnthropicClient(): Anthropic {
  if (!client) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY environment variable is not set')
    }
    client = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
      // A folder of files can hit the rate limit; the SDK then waits as long as the API asks
      maxRetries: 4,
    })
  }
  return client
}

// Reads the document and writes the analysis
export const ANALYSIS_MODEL = 'claude-sonnet-5-6'
// Compares a property's analyses with each other. It reads only short notes, not the PDFs.
export const CROSS_FILE_MODEL = 'claude-sonnet-5-6'
// Chooses which pages of a long document the analysis needs to see
export const PAGE_PICKER_MODEL = 'claude-haiku-5-5'

// Thinking counts toward this limit on both models, so leave room beyond the JSON itself
export const ANALYSIS_MAX_TOKENS = 16_000
export const PAGE_PICKER_MAX_TOKENS = 8_000

// Together these stay inside the route's maxDuration and the client timeout in useAnalysis
export const PAGE_PICKER_TIMEOUT_MS = 30_000
export const ANALYSIS_TIMEOUT_MS = 130_000

/**
 * Read the JSON reply of a request that set `output_config.format`.
 * Throws if the model stopped early, because the JSON is then missing or cut off.
 */
export function readJsonReply(message: Anthropic.Message): unknown {
  if (message.stop_reason !== 'end_turn') {
    throw new Error(`Claude stopped before finishing (${message.stop_reason})`)
  }
  // Replies can begin with thinking blocks, so find the text by type
  const text = message.content.filter((block) => block.type === 'text').at(-1)?.text
  if (!text) throw new Error('Claude returned an empty reply')
  return JSON.parse(text)
}

/** Log token use per request, so the real cost of a document can be measured. */
export function logUsage(step: string, message: Anthropic.Message) {
  const { input_tokens, output_tokens } = message.usage
  console.info(`[analyze] ${step}: ${message.model} in=${input_tokens} out=${output_tokens}`)
}
