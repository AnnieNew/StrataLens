'use client'

import { useParams } from 'next/navigation'
import { useRef, useState } from 'react'
import { useProperty } from '@/hooks/useProperties'
import { useDocuments } from '@/hooks/useDocuments'
import { HealthScoreGauge } from '@/components/analysis/HealthScoreGauge'
import { RiskFlagList } from '@/components/analysis/RiskFlagList'
import { MinutesSummary } from '@/components/analysis/MinutesSummary'
import { CrossFileSummary } from '@/components/analysis/CrossFileSummary'
import { DocumentChecklist } from '@/components/analysis/DocumentChecklist'
import { DocumentTypeView } from '@/components/analysis/DocumentTypeView'
import { Button } from '@/components/ui/Button'
import { DOCUMENT_TYPE_LABELS } from '@/types'
import { formatDate, formatDateTime } from '@/lib/utils'
import { buildPropertyReport, getDisclaimer } from '@/lib/report'
import { downloadExcelReport } from '@/lib/excel-export'
import Link from 'next/link'
import { ChevronLeft, Printer, Link2, FileSpreadsheet, Building2, CheckCircle } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'

export default function ReportPage() {
  const params = useParams()
  const propertyId = params.propertyId as string
  const { property } = useProperty(propertyId)
  const { documents } = useDocuments(propertyId)
  const { toast } = useToast()
  const printRef = useRef<HTMLDivElement>(null)
  const [exporting, setExporting] = useState(false)

  const { analyzedDocs, risks, score, rating, minutes } = buildPropertyReport(documents)

  const handlePrint = () => window.print()

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(window.location.href)
    toast('success', 'Report link copied to clipboard')
  }

  const handleExport = async () => {
    if (!property) return
    setExporting(true)
    try {
      await downloadExcelReport(property, documents)
      toast('success', 'Excel report downloaded')
    } catch (err) {
      console.error('Excel export failed', err)
      toast('error', 'Could not create the Excel file. Please try again.')
    } finally {
      setExporting(false)
    }
  }

  if (!property) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Property not found.</p>
        <Link href="/" className="text-blue-600 hover:underline text-sm mt-2 block">Back to dashboard</Link>
      </div>
    )
  }

  if (analyzedDocs.length === 0) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">No analyzed documents found for this property.</p>
        <Link href={`/properties/${propertyId}`} className="text-blue-600 hover:underline text-sm mt-2 block">
          Back to property
        </Link>
      </div>
    )
  }

  return (
    <div>
      {/* Action bar — hidden on print */}
      <div className="flex items-center justify-between mb-6 no-print">
        <Link
          href={`/properties/${propertyId}`}
          className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Property
        </Link>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={handleCopyLink} size="sm">
            <Link2 className="w-4 h-4" />
            Copy Link
          </Button>
          <Button variant="secondary" onClick={handleExport} loading={exporting} size="sm">
            {!exporting && <FileSpreadsheet className="w-4 h-4" />}
            Export to Excel
          </Button>
          <Button onClick={handlePrint} size="sm">
            <Printer className="w-4 h-4" />
            Print / Save PDF
          </Button>
        </div>
      </div>

      {/* Report content */}
      <div ref={printRef} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        {/* Report Header */}
        <div className="bg-gradient-to-br from-blue-600 to-blue-800 px-8 py-8 text-white">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-blue-200 text-xs font-medium tracking-wide uppercase">StrataLens Analysis Report</p>
              <p className="text-white font-bold text-lg">{property.name}</p>
            </div>
          </div>
          {property.address && (
            <p className="text-blue-200 text-sm mb-3">{property.address}</p>
          )}
          <div className="flex items-center gap-4 text-blue-200 text-sm">
            <span>Generated: {formatDate(new Date().toISOString())}</span>
            <span>·</span>
            <span>{analyzedDocs.length} document{analyzedDocs.length !== 1 ? 's' : ''} analyzed</span>
          </div>
        </div>

        <div className="p-8 space-y-10">
          {minutes && <MinutesSummary summary={minutes} />}
          <CrossFileSummary property={property} documents={documents} />

          {/* Overall Health */}
          <section className="report-section">
            <h2 className="text-xl font-bold text-gray-900 mb-4 pb-2 border-b border-gray-200">
              Overall Assessment
            </h2>
            <div className="flex items-center gap-8">
              <HealthScoreGauge score={score} rating={rating} size="lg" />
              <div>
                <p className="text-gray-600 text-sm mb-3">
                  Based on {analyzedDocs.length} analyzed document{analyzedDocs.length !== 1 ? 's' : ''} across this strata property.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-50 rounded-lg p-3">
                    <div className="text-xl font-bold text-gray-900">{risks.filter(r => r.severity === 'critical').length}</div>
                    <div className="text-xs text-red-600 font-medium">Critical Risks</div>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <div className="text-xl font-bold text-gray-900">{risks.filter(r => r.severity === 'high').length}</div>
                    <div className="text-xs text-orange-600 font-medium">High Risks</div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Consolidated Risk Matrix */}
          {risks.length > 0 && (
            <section className="report-section">
              <h2 className="text-xl font-bold text-gray-900 mb-4 pb-2 border-b border-gray-200">
                Risk Summary ({risks.length} total)
              </h2>
              <div className="space-y-2">
                {risks.slice(0, 20).map((risk, i) => (
                  <div key={i} className={`p-3 rounded-lg border text-sm ${
                    risk.severity === 'critical' ? 'bg-red-50 border-red-200' :
                    risk.severity === 'high' ? 'bg-orange-50 border-orange-200' :
                    risk.severity === 'medium' ? 'bg-yellow-50 border-yellow-200' :
                    'bg-blue-50 border-blue-100'
                  }`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-semibold text-gray-900">{risk.title}</span>
                        <span className="text-gray-400 text-xs ml-2">— {risk.docName}</span>
                        <p className="text-gray-700 mt-0.5 text-xs">{risk.description}</p>
                      </div>
                      <span className={`shrink-0 text-xs font-bold uppercase px-2 py-0.5 rounded-full ${
                        risk.severity === 'critical' ? 'bg-red-200 text-red-800' :
                        risk.severity === 'high' ? 'bg-orange-200 text-orange-800' :
                        risk.severity === 'medium' ? 'bg-yellow-200 text-yellow-800' :
                        'bg-blue-200 text-blue-800'
                      }`}>
                        {risk.severity}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <DocumentChecklist documents={analyzedDocs} />

          {/* Per-document sections */}
          {analyzedDocs.map((doc, index) => (
            <section key={doc.id} className={`report-section ${index > 0 ? 'report-page-break' : ''}`}>
              <h2 className="text-xl font-bold text-gray-900 mb-4 pb-2 border-b border-gray-200">
                {doc.name}
              </h2>
              <div className="text-sm text-gray-500 mb-4">
                {DOCUMENT_TYPE_LABELS[doc.documentType]} · Analyzed {formatDateTime(doc.analysis.analyzedAt)}
              </div>

              <div className="flex items-start gap-6 mb-6">
                <HealthScoreGauge score={doc.analysis.healthScore} rating={doc.analysis.healthRating} size="md" />
                <p className="text-gray-600 text-sm leading-relaxed flex-1">{doc.analysis.executiveSummary}</p>
              </div>

              {doc.analysis.riskFlags.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-base font-semibold text-gray-800 mb-3">Risk Flags</h3>
                  <RiskFlagList flags={doc.analysis.riskFlags} compact />
                </div>
              )}

              {doc.analysis.keyFindings.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-base font-semibold text-gray-800 mb-3">Key Findings</h3>
                  <ul className="space-y-1">
                    {doc.analysis.keyFindings.map((finding, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                        <span className="text-blue-400 mt-0.5">›</span>
                        {finding}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {doc.analysis.recommendedActions.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-base font-semibold text-gray-800 mb-3">Recommended Actions</h3>
                  <ul className="space-y-1">
                    {doc.analysis.recommendedActions.map((action, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-blue-800">
                        <CheckCircle className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                        {action}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <h3 className="text-base font-semibold text-gray-800 mb-3">Document Details</h3>
                <DocumentTypeView
                  documentType={doc.documentType}
                  documentSpecific={doc.analysis.documentSpecific as Record<string, unknown>}
                />
              </div>
            </section>
          ))}

          {/* Disclaimer */}
          <footer className="pt-6 border-t border-gray-200">
            <p className="text-xs text-gray-400 leading-relaxed">
              {getDisclaimer(formatDate(new Date().toISOString()))}
            </p>
            <p className="text-xs text-gray-400 mt-2">
              Generated by StrataLens · Powered by Claude AI
            </p>
          </footer>
        </div>
      </div>
    </div>
  )
}
