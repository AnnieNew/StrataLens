'use client'

import { useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { useProperty } from '@/hooks/useProperties'
import { useAnalysis } from '@/hooks/useAnalysis'
import { DropZone } from '@/components/upload/DropZone'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { createDocument } from '@/lib/storage'
import { useToast } from '@/components/ui/Toast'
import Link from 'next/link'
import { ChevronLeft, CheckCircle } from 'lucide-react'

export default function UploadPage() {
  const params = useParams()
  const propertyId = params.propertyId as string
  const { property } = useProperty(propertyId)
  const { analyze, analyzing, progress } = useAnalysis()
  const { toast } = useToast()
  const router = useRouter()

  const [files, setFiles] = useState<File[]>([])
  const [completed, setCompleted] = useState(false)
  const [currentFileName, setCurrentFileName] = useState('')
  const [currentFileIndex, setCurrentFileIndex] = useState(0)

  if (!property) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Property not found.</p>
      </div>
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (files.length === 0) return

    let successCount = 0
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      setCurrentFileName(file.name)
      setCurrentFileIndex(i)

      const document = createDocument({
        propertyId,
        name: file.name,
        documentType: 'meeting_minutes', // placeholder — overwritten by 'classified' event
        status: 'uploading',
        fileSize: file.size,
      })

      const success = await analyze(document.id, file, property.name)
      if (success) successCount++
    }

    if (successCount > 0) {
      toast('success', `${successCount} document${successCount !== 1 ? 's' : ''} analyzed successfully`)
      setCompleted(true)
    } else {
      toast('error', 'Analysis failed. Check the documents for error details.')
      router.push(`/properties/${propertyId}`)
    }
  }

  if (completed) {
    return (
      <div className="max-w-xl mx-auto text-center py-20">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle className="w-8 h-8 text-green-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Analysis Complete</h2>
        <p className="text-gray-500 mb-6">
          {files.length} document{files.length !== 1 ? 's' : ''} analyzed successfully.
        </p>
        <div className="flex gap-3 justify-center">
          <Button variant="secondary" onClick={() => { setFiles([]); setCompleted(false) }}>
            Upload More
          </Button>
          <Button onClick={() => router.push(`/properties/${propertyId}`)}>
            View Results
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      <Link
        href={`/properties/${propertyId}`}
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-6"
      >
        <ChevronLeft className="w-4 h-4" />
        {property.name}
      </Link>

      <h1 className="text-2xl font-bold text-gray-900 mb-2">Upload Documents</h1>
      <p className="text-gray-500 mb-8">
        Upload strata documents for AI-powered analysis. Each file will be analyzed for risks,
        financial health, and key findings.
      </p>

      <form onSubmit={handleSubmit} className="space-y-8">
        <div>
          <h2 className="text-base font-semibold text-gray-900 mb-3">Add Files</h2>
          <p className="text-sm text-gray-500 mb-3">
            Document type is detected automatically from the file content.
          </p>
          <DropZone files={files} onFilesChange={setFiles} />
        </div>

        {analyzing && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <Spinner className="text-blue-600" />
              <div>
                <p className="text-sm font-medium text-blue-900">
                  Analyzing {currentFileName}
                </p>
                <p className="text-xs text-blue-600 mt-0.5">
                  {files.length > 1 && `File ${currentFileIndex + 1} of ${files.length} · `}
                  {progress || 'Processing...'}
                </p>
              </div>
            </div>
            <p className="text-xs text-blue-600 mt-3">
              This may take 15–60 seconds per document depending on length and complexity.
            </p>
          </div>
        )}

        <div className="flex gap-3">
          <Link href={`/properties/${propertyId}`} className="flex-1">
            <Button type="button" variant="secondary" className="w-full" disabled={analyzing}>
              Cancel
            </Button>
          </Link>
          <Button
            type="submit"
            className="flex-1"
            disabled={files.length === 0 || analyzing}
            loading={analyzing}
          >
            {analyzing ? 'Analyzing...' : `Analyze ${files.length > 0 ? files.length : ''} Document${files.length !== 1 ? 's' : ''}`}
          </Button>
        </div>
      </form>
    </div>
  )
}
