'use client'

import { useParams } from 'next/navigation'
import { useRef, useState } from 'react'
import { useProperty } from '@/hooks/useProperties'
import { useDocuments } from '@/hooks/useDocuments'
import { HealthScoreGauge } from '@/components/analysis/HealthScoreGauge'
import { RiskSummary } from '@/components/analysis/RiskSummary'
import { MinutesSummary } from '@/components/analysis/MinutesSummary'
import { CrossFileSummary } from '@/components/analysis/CrossFileSummary'
import { DocumentChecklist } from '@/components/analysis/DocumentChecklist'
import { FileSummaries } from '@/components/analysis/FileSummaries'
import { Button } from '@/components/ui/Button'
import { formatDate } from '@/lib/utils'
import { buildPropertyReport, getDisclaimer } from '@/lib/report'
import { downloadExcelReport } from '@/lib/excel-export'
import Link from 'next/link'
import { ChevronLeft, Printer, Link2, FileSpreadsheet, Building2 } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'

export default function ReportPage() {
  const params = useParams()
  const propertyId = params.propertyId as string
  const { property } = useProperty(propertyId)
  const { documents } = useDocuments(propertyId)
  const { toast } = useToast()
  const printRef = useRef<HTMLDivElement>(null)
  const [exporting, setExporting] = useState(false)

  const { analyzedDocs, risks, otherRisks, score, rating, minutes } = buildPropertyReport(documents)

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

          {/* Risks the minutes section doesn't already show */}
          {otherRisks.length > 0 && <RiskSummary risks={otherRisks} afterMinutes={!!minutes} />}

          <DocumentChecklist documents={analyzedDocs} />

          <FileSummaries documents={analyzedDocs} />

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
