'use client'

import { useRef, useState } from 'react'
import { Upload, FileText, FolderOpen, X, AlertCircle } from 'lucide-react'
import { UploadFile, readDrop, readFileList, sortUploads } from '@/lib/upload-files'
import { cn, formatFileSize } from '@/lib/utils'
import { Button } from '@/components/ui/Button'

interface DropZoneProps {
  files: UploadFile[]
  onFilesChange: (files: UploadFile[]) => void
  /** Documents already analyzed for this property, which are not worth paying for twice */
  analyzed: { name: string; size: number }[]
}

export function DropZone({ files, onFilesChange, analyzed }: DropZoneProps) {
  const [dragOver, setDragOver] = useState(false)
  const [messages, setMessages] = useState<string[]>([])
  const folderInput = useRef<HTMLInputElement>(null)

  const addFiles = (incoming: UploadFile[]) => {
    const { accepted, messages } = sortUploads(incoming, files, analyzed)
    setMessages(messages)
    if (accepted.length > 0) onFilesChange([...files, ...accepted])
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    try {
      addFiles(await readDrop(e.dataTransfer))
    } catch {
      setMessages(['Some of these files could not be read. Please try adding them again.'])
    }
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Browsers that don't report a cancelled picker as such send an empty list
    if (e.target.files?.length) addFiles(readFileList(e.target.files))
    e.target.value = ''
  }

  const removeFile = (index: number) => {
    onFilesChange(files.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-3">
      <label
        className={cn(
          'flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-xl cursor-pointer transition-all',
          dragOver
            ? 'border-blue-500 bg-blue-50'
            : 'border-gray-300 bg-gray-50 hover:border-gray-400 hover:bg-gray-100'
        )}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <input
          type="file"
          className="hidden"
          accept="application/pdf"
          multiple
          onChange={handleFileInput}
        />
        <Upload className={cn('w-8 h-8 mb-2', dragOver ? 'text-blue-500' : 'text-gray-400')} />
        <p className="text-sm font-medium text-gray-700">
          {dragOver ? 'Drop here' : 'Click to choose PDFs, or drag files or a folder here'}
        </p>
        <p className="text-xs text-gray-400 mt-1">PDF only · Max 50MB per file</p>
      </label>

      <input
        ref={folderInput}
        type="file"
        className="hidden"
        onChange={handleFileInput}
        // Not in React's types, but supported by all current desktop browsers
        {...{ webkitdirectory: '' }}
      />
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        onClick={() => folderInput.current?.click()}
      >
        <FolderOpen className="w-4 h-4" />
        Choose a folder
      </Button>

      {messages.length > 0 && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-3">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="min-w-0 text-sm text-amber-800 space-y-0.5 break-words">
            {messages.map((message) => <p key={message}>{message}</p>)}
          </div>
        </div>
      )}

      {files.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm text-gray-500">
            <p>
              {files.length} file{files.length !== 1 ? 's' : ''} ·{' '}
              {formatFileSize(files.reduce((sum, { file }) => sum + file.size, 0))}
            </p>
            <button type="button" onClick={() => onFilesChange([])} className="hover:text-red-600">
              Remove all
            </button>
          </div>
          <div className="max-h-96 overflow-y-auto space-y-2">
            {files.map(({ file, path }, index) => (
              <div
                key={path + file.size}
                className="flex items-center gap-3 bg-white border border-gray-200 rounded-lg p-3"
              >
                <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
                  <p className="text-xs text-gray-400 truncate">
                    {formatFileSize(file.size)}
                    {path !== file.name && ` · ${path.slice(0, path.lastIndexOf('/'))}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFile(index)}
                  aria-label={`Remove ${file.name}`}
                  className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
