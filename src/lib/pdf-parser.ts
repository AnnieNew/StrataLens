/**
 * Server-side PDF text extraction using unpdf.
 * Used for large PDFs (>20 pages) to avoid excessive token usage with native Claude PDF blocks.
 */
export async function extractPdfText(buffer: Buffer | ArrayBuffer): Promise<string> {
  const { extractText } = await import('unpdf')
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  const result = await extractText(bytes, { mergePages: true })
  return result.text
}

/**
 * Convert a Buffer or ArrayBuffer to a base64 string.
 * Used to prepare PDFs for Claude's native document block.
 */
export function arrayBufferToBase64(buffer: Buffer | ArrayBuffer): string {
  if (buffer instanceof Buffer) {
    return buffer.toString('base64')
  }
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return Buffer.from(binary, 'binary').toString('base64')
}
