import { DocumentType } from '@/types'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'

interface DocumentTypeViewProps {
  documentType: DocumentType
  documentSpecific: Record<string, unknown>
}

function formatCurrency(value: unknown): string {
  if (value === null || value === undefined) return 'N/A'
  const num = Number(value)
  if (isNaN(num)) return String(value)
  return new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }).format(num)
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 border-b border-gray-100 last:border-0">
      <span className="text-sm text-gray-500 shrink-0">{label}</span>
      <span className="text-sm font-medium text-gray-900 text-right">{value}</span>
    </div>
  )
}

function MeetingMinutesView({ data }: { data: Record<string, unknown> }) {
  const deferredItems = Array.isArray(data.deferredItems) ? data.deferredItems : []
  const bylawAmendments = Array.isArray(data.byLawAmendments) ? data.byLawAmendments : []
  const litigationMentions = Array.isArray(data.litigationMentions) ? data.litigationMentions : []
  const upcomingLevies = Array.isArray(data.upcomingLevies) ? data.upcomingLevies : []

  return (
    <div className="space-y-4">
      <Card padding="sm">
        <InfoRow label="Meeting Type" value={String(data.meetingType ?? 'Unknown').toUpperCase()} />
        <InfoRow
          label="Attendance Issues"
          value={
            <Badge variant={data.attendanceIssues ? 'high' : 'green'}>
              {data.attendanceIssues ? 'Yes' : 'No'}
            </Badge>
          }
        />
      </Card>

      {litigationMentions.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-700 mb-2">Litigation Mentions</h4>
          <ul className="space-y-1">
            {litigationMentions.map((item: unknown, i: number) => (
              <li key={i} className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-1.5">
                {String(item)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {upcomingLevies.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-700 mb-2">Upcoming Special Levies</h4>
          <ul className="space-y-1">
            {upcomingLevies.map((item: unknown, i: number) => (
              <li key={i} className="text-sm text-orange-700 bg-orange-50 rounded-lg px-3 py-1.5">
                {String(item)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {deferredItems.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-700 mb-2">Deferred Maintenance Items</h4>
          <div className="space-y-1">
            {deferredItems.map((item: unknown, i: number) => {
              const obj = item as Record<string, unknown>
              return (
                <div key={i} className="flex items-center justify-between text-sm bg-gray-50 rounded-lg px-3 py-1.5">
                  <span className="text-gray-700">{String(obj.item ?? item)}</span>
                  {obj.estimatedCost ? (
                    <span className="text-gray-500 text-xs">{String(obj.estimatedCost)}</span>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {bylawAmendments.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-700 mb-2">Bylaw Amendments</h4>
          <ul className="space-y-1">
            {bylawAmendments.map((item: unknown, i: number) => (
              <li key={i} className="text-sm text-gray-700 bg-gray-50 rounded-lg px-3 py-1.5">
                {String(item)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function FinancialView({ data }: { data: Record<string, unknown> }) {
  const specialLevies = Array.isArray(data.specialLevies) ? data.specialLevies : []
  const crfAdequacy = String(data.crfAdequacy ?? 'unknown')

  return (
    <div className="space-y-4">
      <Card padding="sm">
        <InfoRow label="Fiscal Year" value={String(data.fiscalYear ?? 'N/A')} />
        <InfoRow label="CRF Balance" value={formatCurrency(data.crfBalance)} />
        <InfoRow label="Operating Fund" value={formatCurrency(data.operatingFundBalance)} />
        <InfoRow label="Monthly Strata Fee" value={formatCurrency(data.monthlyStrataFee)} />
        <InfoRow label="Arrears" value={data.arrearsAmount ? formatCurrency(data.arrearsAmount) : 'None'} />
        <InfoRow
          label="CRF Adequacy"
          value={
            <Badge
              variant={
                crfAdequacy === 'well-funded' || crfAdequacy === 'adequate'
                  ? 'green'
                  : crfAdequacy === 'underfunded'
                  ? 'critical'
                  : 'gray'
              }
            >
              {crfAdequacy.replace('-', ' ').replace(/_/g, ' ')}
            </Badge>
          }
        />
      </Card>

      {specialLevies.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-700 mb-2">Special Levies</h4>
          <div className="space-y-2">
            {specialLevies.map((levy: unknown, i: number) => {
              const obj = levy as Record<string, unknown>
              return (
                <div key={i} className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-orange-900">{String(obj.description ?? 'Levy')}</span>
                    <span className="text-orange-700 font-semibold">{formatCurrency(obj.amount)}</span>
                  </div>
                  <span className="text-xs text-orange-600 mt-0.5 block">{String(obj.status ?? '')}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function DepreciationView({ data }: { data: Record<string, unknown> }) {
  const expenses5 = Array.isArray(data.majorExpensesNext5Years) ? data.majorExpensesNext5Years : []
  const expenses10 = Array.isArray(data.majorExpensesNext10Years) ? data.majorExpensesNext10Years : []
  const critical = Array.isArray(data.criticalComponents) ? data.criticalComponents : []
  const fundingStatus = String(data.fundingStatus ?? 'unknown').replace(/_/g, ' ')

  return (
    <div className="space-y-4">
      <Card padding="sm">
        <InfoRow label="Report Year" value={String(data.reportYear ?? 'N/A')} />
        <InfoRow label="Fully Funded Amount" value={formatCurrency(data.fullyFundedAmount)} />
        <InfoRow label="Current CRF Balance" value={formatCurrency(data.currentCrfBalance)} />
        <InfoRow
          label="Projected Shortfall"
          value={
            data.projectedShortfall != null ? (
              <span className={Number(data.projectedShortfall) > 0 ? 'text-red-600 font-semibold' : 'text-green-600'}>
                {formatCurrency(Math.abs(Number(data.projectedShortfall)))}
                {Number(data.projectedShortfall) > 0 ? ' shortfall' : ' surplus'}
              </span>
            ) : 'N/A'
          }
        />
        <InfoRow label="Recommended Annual Contribution" value={formatCurrency(data.recommendedAnnualContribution)} />
        <InfoRow
          label="Funding Status"
          value={
            <Badge
              variant={
                fundingStatus.includes('well') ? 'green'
                : fundingStatus.includes('adequate') ? 'green'
                : fundingStatus.includes('critically') ? 'critical'
                : fundingStatus.includes('under') ? 'high'
                : 'gray'
              }
            >
              {fundingStatus}
            </Badge>
          }
        />
      </Card>

      {critical.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-red-700 mb-2">Critical Components</h4>
          <div className="flex flex-wrap gap-2">
            {critical.map((item: unknown, i: number) => (
              <Badge key={i} variant="critical">{String(item)}</Badge>
            ))}
          </div>
        </div>
      )}

      {expenses5.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-700 mb-2">Major Expenses — Next 5 Years</h4>
          <div className="space-y-1">
            {expenses5.map((exp: unknown, i: number) => {
              const obj = exp as Record<string, unknown>
              return (
                <div key={i} className="flex items-center justify-between text-sm bg-red-50 rounded-lg px-3 py-1.5">
                  <span className="text-gray-700">{String(obj.item ?? '')} ({String(obj.year ?? '')})</span>
                  <span className="font-semibold text-red-700">{formatCurrency(obj.estimatedCost)}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {expenses10.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-700 mb-2">Major Expenses — Next 6–10 Years</h4>
          <div className="space-y-1">
            {expenses10.map((exp: unknown, i: number) => {
              const obj = exp as Record<string, unknown>
              return (
                <div key={i} className="flex items-center justify-between text-sm bg-orange-50 rounded-lg px-3 py-1.5">
                  <span className="text-gray-700">{String(obj.item ?? '')} ({String(obj.year ?? '')})</span>
                  <span className="font-semibold text-orange-700">{formatCurrency(obj.estimatedCost)}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function BylawsView({ data }: { data: Record<string, unknown> }) {
  const petRestrictions = Array.isArray(data.petRestrictions) ? data.petRestrictions : []
  const notableRestrictions = Array.isArray(data.notableRestrictions) ? data.notableRestrictions : []

  function YesNo({ value }: { value: unknown }) {
    if (value === null || value === undefined) return <Badge variant="gray">Unknown</Badge>
    return <Badge variant={value === true ? 'green' : 'critical'}>{value === true ? 'Yes' : 'No'}</Badge>
  }

  return (
    <div className="space-y-4">
      <Card padding="sm">
        <InfoRow label="Rental Allowed" value={<YesNo value={data.rentalAllowed} />} />
        {data.rentalRestrictions ? (
          <InfoRow label="Rental Restrictions" value={String(data.rentalRestrictions)} />
        ) : null}
        {data.rentalCapPercent != null ? (
          <InfoRow label="Rental Cap" value={`${data.rentalCapPercent}% of units`} />
        ) : null}
        <InfoRow label="Short-Term Rental (Airbnb)" value={<YesNo value={data.shortTermRentalAllowed} />} />
        <InfoRow label="Pets Allowed" value={<YesNo value={data.petsAllowed} />} />
        {data.ageRestrictions ? (
          <InfoRow label="Age Restrictions" value={
            <Badge variant="high">{String(data.ageRestrictions)}</Badge>
          } />
        ) : null}
        <InfoRow label="Renovation Approval Required" value={
          <Badge variant={data.renovationApprovalRequired ? 'medium' : 'green'}>
            {data.renovationApprovalRequired ? 'Yes' : 'No'}
          </Badge>
        } />
      </Card>

      {petRestrictions.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-700 mb-2">Pet Restrictions</h4>
          <ul className="space-y-1">
            {petRestrictions.map((item: unknown, i: number) => (
              <li key={i} className="text-sm text-gray-700 bg-gray-50 rounded-lg px-3 py-1.5">
                {String(item)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {notableRestrictions.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-700 mb-2">Notable Restrictions</h4>
          <ul className="space-y-1">
            {notableRestrictions.map((item: unknown, i: number) => (
              <li key={i} className="text-sm text-gray-700 bg-yellow-50 rounded-lg px-3 py-1.5">
                {String(item)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function DocumentTypeView({ documentType, documentSpecific }: DocumentTypeViewProps) {
  switch (documentType) {
    case 'meeting_minutes':
      return <MeetingMinutesView data={documentSpecific} />
    case 'financial_statements':
      return <FinancialView data={documentSpecific} />
    case 'depreciation_report':
      return <DepreciationView data={documentSpecific} />
    case 'bylaws_rules':
      return <BylawsView data={documentSpecific} />
  }
}
