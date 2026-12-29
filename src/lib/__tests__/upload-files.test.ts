import { describe, expect, it } from 'vitest'
import { MAX_FILE_SIZE, UploadFile, getDocumentName, readEntry, sortUploads } from '../upload-files'

function upload(path: string, size = 10, type = 'application/pdf'): UploadFile {
  const name = path.split('/').at(-1)!
  return { path, file: { name, size, type } as File }
}

describe('sortUploads', () => {
  it('keeps the PDFs of a folder and sums up the rest', () => {
    const pdf = upload('Oak/a.pdf')
    const { accepted, messages } = sortUploads(
      [pdf, ...[1, 2, 3, 4].map((n) => upload(`Oak/${n}.jpg`, 10, 'image/jpeg'))],
      [],
      []
    )
    expect(accepted).toEqual([pdf])
    expect(messages).toEqual([
      '4 files are not PDFs: "Oak/1.jpg", "Oak/2.jpg", "Oak/3.jpg" and 1 more',
    ])
  })

  it('ignores hidden system files without a message', () => {
    const pdf = upload('Oak/a.pdf')
    const result = sortUploads([upload('Oak/.DS_Store', 10, ''), upload('Oak/._a.pdf'), pdf], [], [])
    expect(result).toEqual({ accepted: [pdf], messages: [] })
  })

  it('accepts a PDF that has no reported type', () => {
    expect(sortUploads([upload('A.PDF', 10, '')], [], []).accepted).toHaveLength(1)
  })

  it('leaves out files over the size limit', () => {
    const { accepted, messages } = sortUploads([upload('big.pdf', MAX_FILE_SIZE + 1)], [], [])
    expect(accepted).toEqual([])
    expect(messages).toEqual(['"big.pdf" exceeds the 50MB limit'])
  })

  it('leaves out copies in the same batch, files already added and files already analyzed', () => {
    const { accepted, messages } = sortUploads(
      [upload('x/a.pdf'), upload('y/a.pdf'), upload('b.pdf'), upload('c.pdf')],
      [upload('b.pdf')],
      [{ name: 'c.pdf', size: 10 }]
    )
    expect(accepted.map((u) => u.path)).toEqual(['x/a.pdf'])
    expect(messages[0]).toBe('2 files are already added: "y/a.pdf", "b.pdf"')
    expect(messages[1]).toContain('"c.pdf" was already analyzed')
  })

  it('keeps files that share a name but differ in size', () => {
    expect(sortUploads([upload('2022/a.pdf', 1), upload('2023/a.pdf', 2)], [], []).accepted).toHaveLength(2)
  })

  it('says so when there is nothing to add', () => {
    expect(sortUploads([], [], []).messages).toEqual(['No PDF files found'])
  })
})

describe('getDocumentName', () => {
  it('uses the path only when names clash', () => {
    const uploads = [upload('Oak/2022/a.pdf', 1), upload('Oak/2023/a.pdf', 2), upload('Oak/b.pdf')]
    expect(uploads.map((u) => getDocumentName(u, uploads))).toEqual([
      'Oak/2022/a.pdf',
      'Oak/2023/a.pdf',
      'b.pdf',
    ])
  })
})

describe('readEntry', () => {
  const fileEntry = (fullPath: string) =>
    ({
      isFile: true,
      name: fullPath.split('/').at(-1),
      fullPath,
      file: (resolve: (file: File) => void) => resolve(upload(fullPath).file),
    }) as unknown as FileSystemEntry

  const folderEntry = (name: string, batches: FileSystemEntry[][]) =>
    ({
      isFile: false,
      name,
      createReader: () => {
        const left = [...batches]
        return { readEntries: (resolve: (e: FileSystemEntry[]) => void) => resolve(left.shift() ?? []) }
      },
    }) as unknown as FileSystemEntry

  it('reads every batch and subfolder, in natural name order', async () => {
    const sub = folderEntry('sub', [[fileEntry('/Oak/sub/c.pdf')]])
    const oak = folderEntry('Oak', [[fileEntry('/Oak/10.pdf'), sub], [fileEntry('/Oak/2.pdf')]])
    expect((await readEntry(oak)).map((u) => u.path)).toEqual([
      'Oak/2.pdf',
      'Oak/10.pdf',
      'Oak/sub/c.pdf',
    ])
  })
})
