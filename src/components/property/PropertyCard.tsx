'use client'

import Link from 'next/link'
import { Property, StrataDocument } from '@/types'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { MapPin, FileText, ChevronRight, Clock } from 'lucide-react'
import { formatRelativeTime } from '@/lib/utils'

interface PropertyCardProps {
  property: Property
  documents: StrataDocument[]
}

export function PropertyCard({ property, documents }: PropertyCardProps) {
  const completedDocs = documents.filter((d) => d.status === 'complete')
  const analyzingDocs = documents.filter((d) => d.status === 'analyzing' || d.status === 'uploading' || d.status === 'parsing')
  const errorDocs = documents.filter((d) => d.status === 'error')

  const avgScore =
    completedDocs.length > 0
      ? Math.round(
          completedDocs
            .filter((d) => d.analysis?.healthScore !== undefined)
            .reduce((sum, d) => sum + (d.analysis?.healthScore ?? 0), 0) /
            completedDocs.filter((d) => d.analysis?.healthScore !== undefined).length
        )
      : null

  const scoreColor =
    avgScore === null
      ? 'text-gray-400'
      : avgScore >= 70
      ? 'text-green-600'
      : avgScore >= 50
      ? 'text-yellow-600'
      : avgScore >= 30
      ? 'text-orange-600'
      : 'text-red-600'

  return (
    <Link href={`/properties/${property.id}`}>
      <Card
        padding="none"
        className="hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
      >
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-gray-900 group-hover:text-blue-700 transition-colors truncate">
                {property.name}
              </h3>
              {property.address && (
                <p className="flex items-center gap-1 text-sm text-gray-500 mt-1 truncate">
                  <MapPin className="w-3 h-3 shrink-0" />
                  {property.address}
                </p>
              )}
            </div>
            {avgScore !== null && (
              <div className="text-right shrink-0">
                <div className={`text-2xl font-bold ${scoreColor}`}>{avgScore}</div>
                <div className="text-xs text-gray-400">avg score</div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 mt-4">
            <div className="flex items-center gap-1.5 text-sm text-gray-600">
              <FileText className="w-4 h-4 text-gray-400" />
              <span>{documents.length} document{documents.length !== 1 ? 's' : ''}</span>
            </div>
            {analyzingDocs.length > 0 && (
              <Badge variant="blue">{analyzingDocs.length} analyzing</Badge>
            )}
            {errorDocs.length > 0 && (
              <Badge variant="critical">{errorDocs.length} error{errorDocs.length !== 1 ? 's' : ''}</Badge>
            )}
          </div>

          <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
            <div className="flex items-center gap-1 text-xs text-gray-400">
              <Clock className="w-3 h-3" />
              {formatRelativeTime(property.updatedAt)}
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-blue-500 transition-colors" />
          </div>
        </div>
      </Card>
    </Link>
  )
}
