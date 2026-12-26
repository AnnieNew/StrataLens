import { Badge } from '@/components/ui/Badge'
import { buildDocumentChecklist, countOlderAnalyses } from '@/lib/document-checklist'
import type { AnalyzedDocument } from '@/lib/report'

/** What a buyer would normally want that the analyzed files don't have, for the property report */
export function DocumentChecklist({ documents }: { documents: AnalyzedDocument[] }) {
  const items = buildDocumentChecklist(documents)
  const older = countOlderAnalyses(documents)
  if (items.length === 0 && older === 0) return null

  return (
    <section>
      <h2 className="text-xl font-bold text-gray-900 mb-4 pb-2 border-b border-gray-200">
        Missing or Outdated Documents
      </h2>
      <ul className="divide-y divide-gray-100">
        {items.map((item) => (
          <li key={item.title} className="py-2 flex items-start justify-between gap-4 text-sm break-inside-avoid">
            <div className="min-w-0">
              <p className="font-medium text-gray-900">{item.title}</p>
              <p className="text-gray-600 break-words">{item.detail}</p>
            </div>
            <Badge variant={item.status === 'outdated' ? 'high' : 'gray'} className="shrink-0 capitalize">
              {item.status}
            </Badge>
          </li>
        ))}
      </ul>
      {older > 0 && (
        <p className="mt-2 text-xs text-gray-500">
          {older} file{older !== 1 ? 's were' : ' was'} analyzed before the app looked for insurance, parking and
          report details. Delete and upload {older !== 1 ? 'them' : 'it'} again to include {older !== 1 ? 'them' : 'it'}.
        </p>
      )}
    </section>
  )
}
