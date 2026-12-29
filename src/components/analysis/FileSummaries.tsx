import Link from 'next/link'
import { Badge } from '@/components/ui/Badge'
import { getKeyNumbers } from '@/lib/key-numbers'
import type { AnalyzedDocument } from '@/lib/report'
import { DOCUMENT_TYPE_LABELS } from '@/types'

const scoreVariant = (score: number) =>
  score >= 70 ? 'green' : score >= 50 ? 'medium' : score >= 30 ? 'high' : 'critical'

/** Score, summary and key numbers of each file, for the property report */
export function FileSummaries({ documents }: { documents: AnalyzedDocument[] }) {
  return (
    <section>
      <h2 className="text-xl font-bold text-gray-900 mb-2 pb-2 border-b border-gray-200">Files</h2>
      <div className="divide-y divide-gray-200">
        {documents.map((doc) => (
          <div key={doc.id} className="py-4 text-sm break-inside-avoid">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-semibold text-gray-900 break-words">{doc.name}</h3>
                <p className="text-xs text-gray-500">
                  {DOCUMENT_TYPE_LABELS[doc.documentType]}
                  <span className="no-print">
                    {' · '}
                    <Link href={`/documents/${doc.id}`} className="text-blue-600 hover:underline">
                      All details
                    </Link>
                  </span>
                </p>
              </div>
              <Badge variant={scoreVariant(doc.analysis.healthScore)} className="shrink-0 capitalize">
                {Math.round(doc.analysis.healthScore)}/100 {doc.analysis.healthRating}
              </Badge>
            </div>
            <p className="text-gray-700 mt-1">{doc.analysis.executiveSummary}</p>
            <dl className="mt-2 grid sm:grid-cols-2 print:grid-cols-2 gap-x-8 gap-y-1">
              {getKeyNumbers(doc).map(({ label, value }, i) => (
                <div key={i} className="flex justify-between gap-3">
                  <dt className="text-gray-500">{label}</dt>
                  <dd className="font-medium text-gray-900 text-right first-letter:uppercase">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  )
}
