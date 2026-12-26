/**
 * Server-side PDF text extraction using unpdf.
 * Used for large PDFs (>20 pages) to avoid excessive token usage with native Claude PDF blocks.
 */
export async function extractPdfText(buffer: Buffer | ArrayBuffer): Promise<string> {
  const { extractText } = await import('unpdf')
  // unpdf rejects Node Buffers and may detach the memory it is given, so pass it a
  // plain Uint8Array copy. The caller still needs the original for base64 encoding.
  const bytes = Uint8Array.from(new Uint8Array(buffer))
  // Join pages here: unpdf's mergePages collapses all newlines, and text-processor
  // works line by line.
  const { text } = await extractText(bytes, { mergePages: false })
  return text.join('\n')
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
