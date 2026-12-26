import { RiskFlag, RiskSeverity, RiskCategory } from '@/types'
import { Badge } from '@/components/ui/Badge'
import { AlertTriangle, DollarSign, Scale, Wrench, Building2, FileText, HelpCircle } from 'lucide-react'

const SEVERITY_ORDER: RiskSeverity[] = ['critical', 'high', 'medium', 'low']

const categoryIcons: Record<RiskCategory, React.ReactNode> = {
  special_levy: <DollarSign className="w-4 h-4" />,
  litigation: <Scale className="w-4 h-4" />,
  deferred_maintenance: <Wrench className="w-4 h-4" />,
  financial_health: <DollarSign className="w-4 h-4" />,
  bylaw_restriction: <FileText className="w-4 h-4" />,
  governance: <Building2 className="w-4 h-4" />,
  other: <HelpCircle className="w-4 h-4" />,
}

const categoryLabels: Record<RiskCategory, string> = {
  special_levy: 'Special Levy',
  litigation: 'Litigation',
  deferred_maintenance: 'Deferred Maintenance',
  financial_health: 'Financial Health',
  bylaw_restriction: 'Bylaw Restriction',
  governance: 'Governance',
  other: 'Other',
}

interface RiskFlagListProps {
  flags: RiskFlag[]
  compact?: boolean
}

export function RiskFlagList({ flags, compact = false }: RiskFlagListProps) {
  if (flags.length === 0) {
    return (
      <div className="text-center py-6 bg-green-50 rounded-xl border border-green-200">
        <p className="text-green-700 font-medium text-sm">No risk flags identified</p>
        <p className="text-green-600 text-xs mt-1">This document appears to be in good order</p>
      </div>
    )
  }

  const sorted = [...flags].sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)
  )

  return (
    <div className="space-y-2">
      {sorted.map((flag, i) => (
        <div
          key={i}
          className={`rounded-xl border p-4 ${
            flag.severity === 'critical'
              ? 'bg-red-50 border-red-200'
              : flag.severity === 'high'
              ? 'bg-orange-50 border-orange-200'
              : flag.severity === 'medium'
              ? 'bg-yellow-50 border-yellow-200'
              : 'bg-blue-50 border-blue-100'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 ${
                flag.severity === 'critical'
                  ? 'text-red-600'
                  : flag.severity === 'high'
                  ? 'text-orange-600'
                  : flag.severity === 'medium'
                  ? 'text-yellow-600'
                  : 'text-blue-600'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="font-semibold text-sm text-gray-900">{flag.title}</span>
                <Badge variant={flag.severity}>{flag.severity.toUpperCase()}</Badge>
                <Badge variant="gray" className="gap-1">
                  {categoryIcons[flag.category]}
                  {categoryLabels[flag.category]}
                </Badge>
              </div>
              <p className="text-sm text-gray-700 leading-relaxed">{flag.description}</p>
              {!compact && flag.sourceText && (
                <blockquote className="mt-2 text-xs text-gray-500 italic border-l-2 border-gray-300 pl-2">
                  &ldquo;{flag.sourceText}&rdquo;
                  {flag.sourcePage ? <span className="not-italic"> (page {flag.sourcePage})</span> : null}
                </blockquote>
              )}
              {!compact && flag.recommendation && (
                <p className="mt-2 text-xs text-gray-600 bg-white/60 rounded-md px-2 py-1">
                  <span className="font-medium">Recommendation:</span> {flag.recommendation}
                </p>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
