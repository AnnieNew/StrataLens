'use client'

import { StrataDocument } from '@/types'
import { DocumentCard } from './DocumentCard'
import { FileText } from 'lucide-react'

interface DocumentListProps {
  documents: StrataDocument[]
  onDeleteDocument: (id: string) => void
  onResetDocument: (id: string) => void
}

export function DocumentList({ documents, onDeleteDocument, onResetDocument }: DocumentListProps) {
  if (documents.length === 0) {
    return (
      <div className="text-center py-12 bg-white rounded-xl border border-dashed border-gray-300">
        <FileText className="w-10 h-10 text-gray-300 mx-auto mb-3" />
        <p className="text-gray-500 font-medium">No documents yet</p>
        <p className="text-sm text-gray-400 mt-1">
          Upload strata documents to begin analysis
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {documents.map((doc) => (
        <DocumentCard
          key={doc.id}
          document={doc}
          onDelete={() => onDeleteDocument(doc.id)}
          onReset={() => onResetDocument(doc.id)}
        />
      ))}
    </div>
  )
}
