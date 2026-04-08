'use client'

import { useParams } from 'next/navigation'
import { useDocument } from '@/hooks/useDocuments'
import { AnalysisDashboard } from '@/components/analysis/AnalysisDashboard'
import { DocumentStatusBadge } from '@/components/documents/DocumentStatusBadge'
import { Spinner } from '@/components/ui/Spinner'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'

export default function DocumentPage() {
  const params = useParams()
  const documentId = params.documentId as string
  const { document } = useDocument(documentId)

  if (!document) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Document not found.</p>
        <Link href="/" className="text-blue-600 hover:underline text-sm mt-2 block">
          Back to dashboard
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto">
      <Link
        href={`/properties/${document.propertyId}`}
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-6 no-print"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to Property
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-xl font-bold text-gray-900 min-w-0 truncate">{document.name}</h1>
        <DocumentStatusBadge status={document.status} />
      </div>

      {document.status === 'analyzing' || document.status === 'uploading' || document.status === 'parsing' ? (
        <div className="flex flex-col items-center py-20 gap-4">
          <Spinner size="lg" className="text-blue-600" />
          <p className="text-gray-500">Analyzing document...</p>
        </div>
      ) : document.status === 'error' ? (
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
          <p className="text-red-700 font-medium mb-1">Analysis Failed</p>
          <p className="text-red-600 text-sm">{document.errorMessage}</p>
          <Link
            href={`/properties/${document.propertyId}/upload`}
            className="text-blue-600 hover:underline text-sm mt-3 block"
          >
            Upload again
          </Link>
        </div>
      ) : document.analysis ? (
        <AnalysisDashboard document={document} />
      ) : (
        <div className="text-center py-20 text-gray-500">
          <p>No analysis available for this document.</p>
        </div>
      )}
    </div>
  )
}
