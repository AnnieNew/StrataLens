import { Badge } from '@/components/ui/Badge'
import type { MinutesSummary as Summary } from '@/lib/minutes-summary'

/** What the meeting minutes mention, grouped by topic, for the top of the property report */
export function MinutesSummary({ summary }: { summary: Summary }) {
  const { docCount, topics } = summary
  return (
    // Not a report-section: it can be longer than a printed page, so it has to be able to break
    <section>
      <h2 className="text-xl font-bold text-gray-900 mb-1">From the Meeting Minutes</h2>
      <p className="text-sm text-gray-500 mb-4 pb-2 border-b border-gray-200">
        {topics.length > 0 ? 'Grouped by topic' : 'Nothing to report'} from {docCount} minutes file
        {docCount !== 1 ? 's' : ''}
      </p>
      <div className="space-y-6">
        {topics.map((topic) => (
          <div key={topic.title}>
            <h3 className="text-base font-semibold text-gray-800 mb-1 break-after-avoid">
              {topic.title} <span className="font-normal text-gray-400">({topic.items.length})</span>
            </h3>
            <ul className="divide-y divide-gray-100">
              {topic.items.map((item, i) => (
                <li key={i} className="py-2 flex items-start justify-between gap-4 text-sm break-inside-avoid">
                  <div className="min-w-0">
                    {item.title && <p className="font-medium text-gray-900">{item.title}</p>}
                    <p className="text-gray-700 break-words">
                      {item.text}{' '}
                      <span className="text-xs text-gray-500">
                        ({item.docName}
                        {item.page ? `, page ${item.page}` : ''})
                      </span>
                    </p>
                  </div>
                  {item.severity && (
                    <Badge variant={item.severity} className="shrink-0 capitalize">
                      {item.severity}
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
