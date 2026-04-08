import { DocumentType, DOCUMENT_TYPE_LABELS, DOCUMENT_TYPE_DESCRIPTIONS } from '@/types'

interface DocumentTypeSelectorProps {
  value: DocumentType
  onChange: (type: DocumentType) => void
}

const DOCUMENT_TYPES: DocumentType[] = [
  'meeting_minutes',
  'financial_statements',
  'depreciation_report',
  'bylaws_rules',
]

export function DocumentTypeSelector({ value, onChange }: DocumentTypeSelectorProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {DOCUMENT_TYPES.map((type) => (
        <button
          key={type}
          type="button"
          onClick={() => onChange(type)}
          className={`text-left p-3 rounded-lg border-2 transition-all ${
            value === type
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-200 hover:border-gray-300 bg-white'
          }`}
        >
          <div
            className={`font-medium text-sm ${value === type ? 'text-blue-700' : 'text-gray-900'}`}
          >
            {DOCUMENT_TYPE_LABELS[type]}
          </div>
          <div className="text-xs text-gray-500 mt-0.5 leading-snug">
            {DOCUMENT_TYPE_DESCRIPTIONS[type]}
          </div>
        </button>
      ))}
    </div>
  )
}
