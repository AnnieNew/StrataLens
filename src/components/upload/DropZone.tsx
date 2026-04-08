'use client'

import { useCallback, useState } from 'react'
import { Upload, FileText, X, AlertCircle } from 'lucide-react'
import { formatFileSize } from '@/lib/utils'
import { cn } from '@/lib/utils'

const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50MB

interface DropZoneProps {
  files: File[]
  onFilesChange: (files: File[]) => void
  multiple?: boolean
}

export function DropZone({ files, onFilesChange, multiple = true }: DropZoneProps) {
  const [dragOver, setDragOver] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  const validateAndAddFiles = useCallback(
    (newFiles: FileList | File[]) => {
      const validFiles: File[] = []
      const newErrors: string[] = []

      Array.from(newFiles).forEach((file) => {
        if (file.type !== 'application/pdf') {
          newErrors.push(`"${file.name}" is not a PDF`)
          return
        }
        if (file.size > MAX_FILE_SIZE) {
          newErrors.push(`"${file.name}" exceeds the 50MB limit`)
          return
        }
        if (files.some((f) => f.name === file.name && f.size === file.size)) {
          newErrors.push(`"${file.name}" is already added`)
          return
        }
        validFiles.push(file)
      })

      if (newErrors.length > 0) setErrors(newErrors)
      if (validFiles.length > 0) {
        onFilesChange(multiple ? [...files, ...validFiles] : validFiles)
      }
    },
    [files, multiple, onFilesChange]
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragOver(false)
      setErrors([])
      validateAndAddFiles(e.dataTransfer.files)
    },
    [validateAndAddFiles]
  )

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrors([])
    if (e.target.files) {
      validateAndAddFiles(e.target.files)
      e.target.value = ''
    }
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
          multiple={multiple}
          onChange={handleFileInput}
        />
        <Upload className={cn('w-8 h-8 mb-2', dragOver ? 'text-blue-500' : 'text-gray-400')} />
        <p className="text-sm font-medium text-gray-700">
          {dragOver ? 'Drop files here' : 'Click or drag PDF files here'}
        </p>
        <p className="text-xs text-gray-400 mt-1">PDF only · Max 50MB per file</p>
      </label>

      {errors.length > 0 && (
        <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg p-3">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
          <div className="text-sm text-red-700 space-y-0.5">
            {errors.map((e, i) => <p key={i}>{e}</p>)}
          </div>
        </div>
      )}

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((file, index) => (
            <div
              key={index}
              className="flex items-center gap-3 bg-white border border-gray-200 rounded-lg p-3"
            >
              <FileText className="w-4 h-4 text-blue-500 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
                <p className="text-xs text-gray-400">{formatFileSize(file.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => removeFile(index)}
                className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
