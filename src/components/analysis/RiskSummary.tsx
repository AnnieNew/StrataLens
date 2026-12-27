import { Badge } from '@/components/ui/Badge'
import type { ReportRisk } from '@/lib/report'

const CARD_COLORS = {
  critical: 'bg-red-50 border-red-200',
  high: 'bg-orange-50 border-orange-200',
  medium: 'bg-yellow-50 border-yellow-200',
}

function Source({ risk }: { risk: ReportRisk }) {
  return (
    <span className="text-xs text-gray-500">
      ({risk.docName}
      {risk.sourcePage ? `, page ${risk.sourcePage}` : ''})
    </span>
  )
}

/** Risks for the property report. Minor ones take one line each. */
export function RiskSummary({ risks, afterMinutes }: { risks: ReportRisk[]; afterMinutes: boolean }) {
  const minor = risks.filter((r) => r.severity === 'low')
  return (
    // Not a report-section: it can be longer than a printed page, so it has to be able to break
    <section>
      <h2 className="text-xl font-bold text-gray-900 mb-4 pb-2 border-b border-gray-200">
        {afterMinutes ? 'Risks From the Other Files' : 'Risks'} ({risks.length})
      </h2>
      <div className="space-y-2">
        {risks.map((risk, i) =>
          risk.severity === 'low' ? null : (
            <div key={i} className={`p-3 rounded-lg border text-sm break-inside-avoid ${CARD_COLORS[risk.severity]}`}>
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold text-gray-900">{risk.title}</p>
                <Badge variant={risk.severity} className="shrink-0 capitalize">{risk.severity}</Badge>
              </div>
              <p className="text-gray-700 break-words">
                {risk.description} <Source risk={risk} />
              </p>
            </div>
          )
        )}
      </div>
      {minor.length > 0 && (
        <>
          <h3 className="text-base font-semibold text-gray-800 mt-4 mb-1 break-after-avoid">Minor points</h3>
          <ul className="space-y-1 text-sm text-gray-700">
            {minor.map((risk, i) => (
              <li key={i} className="break-words break-inside-avoid">
                <span className="font-medium text-gray-900">{risk.title}:</span> {risk.description}{' '}
                <Source risk={risk} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
