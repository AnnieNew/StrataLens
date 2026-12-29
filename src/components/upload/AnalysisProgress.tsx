import { AlertCircle, CheckCircle, Clock } from 'lucide-react'
import { AnalysisItem } from '@/hooks/useAnalysis'
import { getDocumentName } from '@/lib/upload-files'
import { Spinner } from '@/components/ui/Spinner'

const ICONS = {
  waiting: <Clock className="w-4 h-4 text-gray-400" />,
  analyzing: <Spinner size="sm" className="text-blue-600" />,
  complete: <CheckCircle className="w-4 h-4 text-green-600" />,
  error: <AlertCircle className="w-4 h-4 text-red-500" />,
}

const LABELS = { waiting: 'Waiting', analyzing: 'Analyzing', complete: 'Analyzed', error: 'Failed' }

export function AnalysisProgress({ items }: { items: AnalysisItem[] }) {
  const uploads = items.map((i) => i.upload)
  const finished = items.filter((i) => i.status === 'complete' || i.status === 'error').length

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-gray-900" role="status">
        {finished} of {items.length} file{items.length !== 1 ? 's' : ''} finished
      </p>
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-blue-600 transition-all"
          style={{ width: `${(finished / items.length) * 100}%` }}
        />
      </div>
      <ul className="space-y-2">
        {items.map(({ upload, status, message }) => (
          <li
            key={upload.path + upload.file.size}
            className="flex items-center gap-3 bg-white border border-gray-200 rounded-lg p-3"
          >
            <span className="shrink-0">{ICONS[status]}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-900 truncate">
                {getDocumentName(upload, uploads)}
              </p>
              <p className={`text-xs ${status === 'error' ? 'text-red-600' : 'text-gray-500'}`}>
                {message ?? LABELS[status]}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
