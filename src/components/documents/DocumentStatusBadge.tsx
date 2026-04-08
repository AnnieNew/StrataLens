import { DocumentStatus } from '@/types'
import { Badge } from '@/components/ui/Badge'
import { Spinner } from '@/components/ui/Spinner'

interface DocumentStatusBadgeProps {
  status: DocumentStatus
}

export function DocumentStatusBadge({ status }: DocumentStatusBadgeProps) {
  switch (status) {
    case 'uploading':
      return (
        <Badge variant="blue" className="gap-1.5">
          <Spinner size="sm" className="w-3 h-3" />
          Uploading
        </Badge>
      )
    case 'parsing':
      return (
        <Badge variant="blue" className="gap-1.5">
          <Spinner size="sm" className="w-3 h-3" />
          Parsing
        </Badge>
      )
    case 'analyzing':
      return (
        <Badge variant="blue" className="gap-1.5">
          <Spinner size="sm" className="w-3 h-3" />
          Analyzing
        </Badge>
      )
    case 'complete':
      return <Badge variant="green">Complete</Badge>
    case 'error':
      return <Badge variant="critical">Error</Badge>
  }
}
