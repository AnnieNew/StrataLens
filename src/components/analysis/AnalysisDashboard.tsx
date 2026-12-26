import { StrataDocument } from '@/types'
import { DOCUMENT_TYPE_LABELS } from '@/types'
import { HealthScoreGauge } from './HealthScoreGauge'
import { RiskFlagList } from './RiskFlagList'
import { DocumentTypeView } from './DocumentTypeView'
import { Card } from '@/components/ui/Card'
import { formatDateTime, formatPageList } from '@/lib/utils'
import { CheckCircle, ChevronRight } from 'lucide-react'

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

      {/* Key Findings */}
      {analysis.keyFindings.length > 0 && (
        <Card>
          <h3 className="text-base font-semibold text-gray-900 mb-3">Key Findings</h3>
          <ul className="space-y-2">
            {analysis.keyFindings.map((finding, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                <ChevronRight className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                {finding}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Document-type specific */}
      <section>
        <h3 className="text-base font-semibold text-gray-900 mb-3">Document Details</h3>
        <DocumentTypeView
          documentType={documentType}
          documentSpecific={analysis.documentSpecific as Record<string, unknown>}
        />
      </section>

      {/* Recommended Actions */}
      {analysis.recommendedActions.length > 0 && (
        <Card className="border-blue-200 bg-blue-50">
          <h3 className="text-base font-semibold text-blue-900 mb-3">Recommended Actions</h3>
          <ul className="space-y-2">
            {analysis.recommendedActions.map((action, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-blue-800">
                <CheckCircle className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                {action}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
