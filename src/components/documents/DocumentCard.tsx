'use client'

import { useState } from 'react'
import Link from 'next/link'
import { StrataDocument } from '@/types'
import { DOCUMENT_TYPE_LABELS } from '@/types'
import { Card } from '@/components/ui/Card'
import { DocumentStatusBadge } from './DocumentStatusBadge'
import { formatDate, formatFileSize } from '@/lib/utils'
import { FileText, ChevronRight, AlertTriangle, Trash2, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'

interface DocumentCardProps {
  document: StrataDocument
  onDelete: () => void
  onReset: () => void
}

export function DocumentCard({ document, onDelete, onReset }: DocumentCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  const score = document.analysis?.healthScore
  const scoreColor =
    score === undefined
      ? null
      : score >= 70
      ? 'text-green-600 bg-green-50'
      : score >= 50
      ? 'text-yellow-600 bg-yellow-50'
      : score >= 30
      ? 'text-orange-600 bg-orange-50'
      : 'text-red-600 bg-red-50'

  const criticalFlags =
    document.analysis?.riskFlags.filter(
      (f) => f.severity === 'critical' || f.severity === 'high'
    ).length ?? 0

  const isStuck =
    document.status === 'analyzing' || document.status === 'uploading'

  const inner = (
    <Card
      padding="none"
      className={cn(
        'transition-all',
        document.status === 'complete' &&
          'hover:border-blue-300 hover:shadow-md cursor-pointer group'
      )}
    >
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
            <FileText className="w-4 h-4 text-gray-500" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm text-gray-900 truncate group-hover:text-blue-700 transition-colors">
                  {document.name}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {DOCUMENT_TYPE_LABELS[document.documentType]} · {formatFileSize(document.fileSize)}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {/* Score badge */}
                {score !== undefined && (
                  <div className={cn('text-right px-2 py-1 rounded-lg mr-1', scoreColor)}>
                    <div className="text-lg font-bold leading-none">{score}</div>
                    <div className="text-xs opacity-70">score</div>
                  </div>
                )}

                {/* Reset button — only for stuck or errored docs */}
                {(isStuck || document.status === 'error') && (
                  <button
                    onClick={(e) => { e.preventDefault(); onReset() }}
                    title={isStuck ? 'Cancel analysis' : 'Reset to retry'}
                    className="p-1.5 text-gray-400 hover:text-orange-600 hover:bg-orange-50 rounded-md transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}

                {/* Delete button */}
                {confirmDelete ? (
                  <div className="flex items-center gap-1" onClick={(e) => e.preventDefault()}>
                    <span className="text-xs text-gray-500">Delete?</span>
                    <button
                      onClick={(e) => { e.preventDefault(); onDelete() }}
                      className="text-xs px-2 py-1 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
                    >
                      Yes
                    </button>
                    <button
                      onClick={(e) => { e.preventDefault(); setConfirmDelete(false) }}
                      className="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={(e) => { e.preventDefault(); setConfirmDelete(true) }}
                    title="Delete document"
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between mt-2">
              <div className="flex items-center gap-2">
                <DocumentStatusBadge status={document.status} />
                {criticalFlags > 0 && (
                  <span className="flex items-center gap-1 text-xs text-orange-700">
                    <AlertTriangle className="w-3 h-3" />
                    {criticalFlags} issue{criticalFlags !== 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">{formatDate(document.uploadedAt)}</span>
                {document.status === 'complete' && (
                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-blue-500 transition-colors" />
                )}
              </div>
            </div>

            {document.status === 'error' && document.errorMessage && (
              <p className="text-xs text-red-600 mt-2 bg-red-50 rounded-md px-2 py-1">
                {document.errorMessage}
              </p>
            )}
          </div>
        </div>
      </div>
    </Card>
  )

  if (document.status === 'complete') {
    return <Link href={`/documents/${document.id}`}>{inner}</Link>
  }

  return inner
}
