'use client'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useCrossFileCheck } from '@/hooks/useCrossFileCheck'
import { STATUS_LABELS } from '@/lib/cross-file'
import { Property, StrataDocument } from '@/types'

/** Matters that come up in several of the property's documents, for the property report */
export function CrossFileSummary({
  property,
  documents,
}: {
  property: Property
  documents: StrataDocument[]
}) {
  const { enoughDocs, check, paused, error, startNow } = useCrossFileCheck(property, documents)
  if (!enoughDocs) return null

  return (
    // Not a report-section: it can be longer than a printed page, so it has to be able to break
    <section className={check ? undefined : 'no-print'}>
      <h2 className="text-xl font-bold text-gray-900 mb-1">Seen in More Than One Document</h2>
      <p className="text-sm text-gray-500 mb-4 pb-2 border-b border-gray-200">
        The same matter coming up across this property&apos;s files
      </p>

      {check ? (
        check.issues.length === 0 ? (
          <p className="text-sm text-gray-500">No matter was found in more than one document.</p>
        ) : (
          <div className="space-y-4">
            {check.issues.map((issue, i) => (
              <div key={i} className="rounded-xl border border-gray-200 p-4 text-sm break-inside-avoid">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="font-semibold text-gray-900">{issue.title}</h3>
                  <Badge variant={issue.severity} className="capitalize">{issue.severity}</Badge>
                  <Badge variant={issue.status === 'resolved' ? 'green' : 'gray'}>
                    {STATUS_LABELS[issue.status]}
                  </Badge>
                </div>
                <p className="text-gray-700">{issue.summary}</p>
                <ul className="mt-2 space-y-1 border-l-2 border-gray-200 pl-3">
                  {issue.mentions.map((mention, j) => (
                    <li key={j} className="text-xs text-gray-600 break-words">
                      <span className="font-medium text-gray-800">
                        {mention.docName}
                        {mention.docDate ? ` (${mention.docDate})` : ''}
                        {mention.page ? `, page ${mention.page}` : ''}:
                      </span>{' '}
                      {mention.text}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-gray-600">
                  <span className="font-medium">Recommendation:</span> {issue.recommendation}
                </p>
              </div>
            ))}
          </div>
        )
      ) : error || paused ? (
        <div className="flex items-center gap-3">
          <p className="text-sm text-gray-500">
            {error ?? 'This runs by itself once every file has been analyzed.'}
          </p>
          <Button variant="secondary" size="sm" onClick={startNow}>
            {error ? 'Try again' : 'Check now'}
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Spinner size="sm" />
          Comparing the files...
        </div>
      )}
    </section>
  )
}
