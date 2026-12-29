/** Sorting out what a user picked or dropped: single files, or folders with anything in them. */

export const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50MB

export interface UploadFile {
  file: File
  /** Path including the picked folder, such as "Oak St/2023/Minutes.pdf". Just the name for a single file. */
  path: string
}

type NamedFile = { name: string; size: number }

function isPdf(file: File): boolean {
  // Some systems report no type at all, so fall back to the extension
  return file.type === 'application/pdf' || (file.type === '' && /\.pdf$/i.test(file.name))
}

function isSameFile(a: NamedFile, b: NamedFile): boolean {
  return a.name === b.name && a.size === b.size
}

/**
 * Split newly picked files into the ones to add and messages about the ones left out.
 * `analyzed` holds the property's finished documents, so that adding a folder again
 * only picks up what is new in it.
 */
export function sortUploads(
  incoming: UploadFile[],
  added: UploadFile[],
  analyzed: NamedFile[]
): { accepted: UploadFile[]; messages: string[] } {
  const accepted: UploadFile[] = []
  const notPdf: string[] = []
  const tooLarge: string[] = []
  const repeated: string[] = []
  const alreadyAnalyzed: string[] = []

  for (const upload of incoming) {
    const { file, path } = upload
    // .DS_Store, and the "._Minutes.pdf" stubs macOS leaves on shared drives
    if (file.name.startsWith('.')) continue

    if (!isPdf(file)) notPdf.push(path)
    else if (file.size > MAX_FILE_SIZE) tooLarge.push(path)
    else if ([...added, ...accepted].some((u) => isSameFile(u.file, file))) repeated.push(path)
    else if (analyzed.some((doc) => isSameFile(doc, file))) alreadyAnalyzed.push(path)
    else accepted.push(upload)
  }

  const messages = [
    describeSkipped(notPdf, 'is not a PDF', 'are not PDFs'),
    describeSkipped(tooLarge, 'exceeds the 50MB limit', 'exceed the 50MB limit'),
    describeSkipped(repeated, 'is already added', 'are already added'),
    describeSkipped(
      alreadyAnalyzed,
      'was already analyzed for this property. Delete the old one first to analyze it again',
      'were already analyzed for this property. Delete the old ones first to analyze them again'
    ),
  ].filter((message) => message !== null)

  if (accepted.length === 0 && messages.length === 0) messages.push('No PDF files found')
  return { accepted, messages }
}

function describeSkipped(paths: string[], one: string, many: string): string | null {
  if (paths.length === 0) return null
  if (paths.length === 1) return `"${paths[0]}" ${one}`
  const shown = paths.slice(0, 3).map((path) => `"${path}"`).join(', ')
  const rest = paths.length > 3 ? ` and ${paths.length - 3} more` : ''
  return `${paths.length} files ${many}: ${shown}${rest}`
}

/** Name to save a document under: the file name, or its path when another upload has the same name. */
export function getDocumentName(upload: UploadFile, uploads: UploadFile[]): string {
  const clashes = uploads.some((u) => u !== upload && u.file.name === upload.file.name)
  return clashes ? upload.path : upload.file.name
}

/** Files from an <input type="file">, with or without `webkitdirectory`. */
export function readFileList(files: FileList): UploadFile[] {
  return Array.from(files, (file) => ({ file, path: file.webkitRelativePath || file.name }))
}

/** Files from a drop, including everything inside dropped folders. */
export async function readDrop(data: DataTransfer): Promise<UploadFile[]> {
  // The browser empties `data` once the drop event ends, so take the entries before any await
  const entries = Array.from(data.items)
    .map((item) => item.webkitGetAsEntry())
    .filter((entry) => entry !== null)
  if (entries.length === 0) return readFileList(data.files)
  return (await Promise.all(entries.map(readEntry))).flat()
}

export async function readEntry(entry: FileSystemEntry): Promise<UploadFile[]> {
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) =>
      (entry as FileSystemFileEntry).file(resolve, reject)
    )
    return [{ file, path: entry.fullPath.replace(/^\//, '') }]
  }

  const reader = (entry as FileSystemDirectoryEntry).createReader()
  const children: FileSystemEntry[] = []
  // Chrome hands over at most 100 entries per call; an empty batch means the end
  while (true) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
      reader.readEntries(resolve, reject)
    )
    if (batch.length === 0) break
    children.push(...batch)
  }
  children.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  return (await Promise.all(children.map(readEntry))).flat()
}
