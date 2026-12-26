/**
 * Server-side PDF text extraction using unpdf. Returns one string per page, in order.
 */
export async function extractPdfPages(buffer: Buffer | ArrayBuffer): Promise<string[]> {
  const { extractText } = await import('unpdf')
  // unpdf rejects Node Buffers and may detach the memory it is given, so pass it a
  // plain Uint8Array copy. The caller still needs the original for base64 encoding.
  const bytes = Uint8Array.from(new Uint8Array(buffer))
  // unpdf's mergePages would collapse all newlines and lose the page boundaries.
  const { text } = await extractText(bytes, { mergePages: false })
  return text
}

/** Text of the whole PDF, with pages joined by a newline. */
export async function extractPdfText(buffer: Buffer | ArrayBuffer): Promise<string> {
  return (await extractPdfPages(buffer)).join('\n')
}

/**
 * Copy the given pages (1-indexed) into a new PDF, keeping their original layout.
 * Throws on PDFs that pdf-lib can't open, such as encrypted ones.
 */
export async function extractPdfSubset(buffer: Buffer, pageNumbers: number[]): Promise<Buffer> {
  const { PDFDocument } = await import('pdf-lib')
  const source = await PDFDocument.load(buffer)
  const subset = await PDFDocument.create()
  const pages = await subset.copyPages(source, pageNumbers.map((n) => n - 1))
  pages.forEach((page) => subset.addPage(page))
  return Buffer.from(await subset.save())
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
