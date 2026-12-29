import { StrataDocument } from '@/types'
import { DOCUMENT_TYPE_LABELS } from '@/types'
import { HealthScoreGauge } from './HealthScoreGauge'
import { RiskFlagList } from './RiskFlagList'
import { DocumentTypeView } from './DocumentTypeView'
import { Card } from '@/components/ui/Card'
import { formatDateTime, formatPageList } from '@/lib/utils'

interface AnalysisDashboardProps {
  document: StrataDocument
}

export function AnalysisDashboard({ document }: AnalysisDashboardProps) {
  const { analysis, documentType } = document

  if (!analysis) return null

  return (
    <div className="space-y-6">
      {/* Summary header */}
      <Card>
        <div className="flex items-start gap-6">
          <HealthScoreGauge
            score={analysis.healthScore}
            rating={analysis.healthRating}
            size="lg"
          />
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-medium text-gray-400 uppercase tracking-wide">
                {DOCUMENT_TYPE_LABELS[documentType]}
              </span>
            </div>
            <h2 className="text-lg font-bold text-gray-900 mb-2">{document.name}</h2>
            <p className="text-gray-600 text-sm leading-relaxed">{analysis.executiveSummary}</p>
            <p className="text-xs text-gray-400 mt-3">
              Analyzed {formatDateTime(analysis.analyzedAt)}
            </p>
            {analysis.omittedPages && analysis.omittedPages.length > 0 && (
              <p className="text-xs text-gray-400 mt-1">
                Pages not analyzed because they looked irrelevant: {formatPageList(analysis.omittedPages)}
              </p>
            )}
          </div>
        </div>
      </Card>

      {/* Risk Flags */}
      <section>
        <h3 className="text-base font-semibold text-gray-900 mb-3">
          Risk Flags ({analysis.riskFlags.length})
        </h3>
        <RiskFlagList flags={analysis.riskFlags} />
      </section>

      {/* Document-type specific */}
      <section>
        <h3 className="text-base font-semibold text-gray-900 mb-3">Document Details</h3>
        <DocumentTypeView
          documentType={documentType}
          documentSpecific={analysis.documentSpecific as Record<string, unknown>}
        />
      </section>
    </div>
  )
}
