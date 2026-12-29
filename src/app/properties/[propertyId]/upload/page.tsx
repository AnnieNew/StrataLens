'use client'

import { useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { useProperty } from '@/hooks/useProperties'
import { useAnalysis } from '@/hooks/useAnalysis'
import { useDocuments } from '@/hooks/useDocuments'
import { AnalysisProgress } from '@/components/upload/AnalysisProgress'
import { TestNotice } from '@/components/layout/TestNotice'
import { DropZone } from '@/components/upload/DropZone'
import { Button } from '@/components/ui/Button'
import { UploadFile } from '@/lib/upload-files'
import { useToast } from '@/components/ui/Toast'
import Link from 'next/link'
import { ChevronLeft, CheckCircle } from 'lucide-react'

export default function UploadPage() {
  const params = useParams()
  const propertyId = params.propertyId as string
  const { property } = useProperty(propertyId)
  const { documents } = useDocuments(propertyId)
  const { items, analyzing, start, retryFailed, reset } = useAnalysis(
    propertyId,
    property?.name ?? ''
  )
  const { toast } = useToast()
  const router = useRouter()

  const [files, setFiles] = useState<UploadFile[]>([])

  if (!property) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Property not found.</p>
      </div>
    )
  }

  // Documents that shared a name with another upload were saved under their path
  const analyzed = documents
    .filter((d) => d.status === 'complete')
    .map((d) => ({ name: d.name.split('/').at(-1)!, size: d.fileSize }))

  const failedCount = items.filter((i) => i.status === 'error').length
  const showResults = () => router.push(`/properties/${propertyId}`)

  const announce = (failed: number) => {
    if (failed > 0) toast('error', `${failed} document${failed !== 1 ? 's' : ''} could not be analyzed`)
    else toast('success', 'All documents analyzed')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (files.length > 0) announce(await start(files))
  }

  if (items.length > 0 && !analyzing && failedCount === 0) {
    return (
      <div className="max-w-xl mx-auto text-center py-20">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle className="w-8 h-8 text-green-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Analysis Complete</h2>
        <p className="text-gray-500 mb-6">
          {items.length} document{items.length !== 1 ? 's' : ''} analyzed successfully.
        </p>
        <div className="flex gap-3 justify-center">
          <Button variant="secondary" onClick={() => { setFiles([]); reset() }}>
            Upload More
          </Button>
          <Button onClick={showResults}>View Results</Button>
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
      <div className="mb-6">
        <TestNotice />
      </div>

      {items.length > 0 ? (
        <div className="space-y-6">
          {analyzing ? (
            <p className="text-sm text-blue-700 bg-blue-50 border border-blue-200 rounded-lg p-3">
              Each document can take a minute or more. Keep this tab open until all of them are
              finished.
            </p>
          ) : (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {items.length - failedCount} of {items.length} documents analyzed. {failedCount} failed
              and can be tried again.
            </p>
          )}
          {!analyzing && (
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={showResults}>
                View Results
              </Button>
              <Button className="flex-1" onClick={async () => announce(await retryFailed())}>
                Retry {failedCount} Failed
              </Button>
            </div>
          )}
          <AnalysisProgress items={items} />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-8">
          <div>
            <h2 className="text-base font-semibold text-gray-900 mb-3">Add Files</h2>
            <p className="text-sm text-gray-500 mb-3">
              Document type is detected automatically from the file content.
            </p>
            <DropZone files={files} onFilesChange={setFiles} analyzed={analyzed} />
          </div>

          <div className="flex gap-3">
            <Link href={`/properties/${propertyId}`} className="flex-1">
              <Button type="button" variant="secondary" className="w-full">
                Cancel
              </Button>
            </Link>
            <Button type="submit" className="flex-1" disabled={files.length === 0}>
              {`Analyze ${files.length > 0 ? files.length : ''} Document${files.length !== 1 ? 's' : ''}`}
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
