import { HealthRating } from '@/types'
import { cn } from '@/lib/utils'

interface HealthScoreGaugeProps {
  score: number
  rating: HealthRating
  size?: 'sm' | 'md' | 'lg'
}

const ratingLabels: Record<HealthRating, string> = {
  critical: 'Critical Risk',
  poor: 'Poor Health',
  moderate: 'Moderate',
  good: 'Good Health',
  excellent: 'Excellent',
}

function getScoreColor(score: number): string {
  if (score >= 70) return '#16a34a' // green-600
  if (score >= 50) return '#ca8a04' // yellow-600
  if (score >= 30) return '#ea580c' // orange-600
  return '#dc2626' // red-600
}

export function HealthScoreGauge({ score, rating, size = 'md' }: HealthScoreGaugeProps) {
  const sizeMap = { sm: 80, md: 120, lg: 160 }
  const dim = sizeMap[size]
  const cx = dim / 2
  const cy = dim / 2
  const r = (dim / 2) * 0.75
  const strokeWidth = size === 'sm' ? 8 : 10

  // Arc geometry (180 degree arc from left to right)
  const startAngle = -180
  const endAngle = 0
  const angleRange = endAngle - startAngle
  const clampedScore = Math.max(0, Math.min(100, score))
  const fillAngle = (clampedScore / 100) * angleRange
  const currentAngle = startAngle + fillAngle

  function polarToCartesian(centerX: number, centerY: number, radius: number, angleDeg: number) {
    const angleRad = ((angleDeg - 90) * Math.PI) / 180
    return {
      x: centerX + radius * Math.cos(angleRad),
      y: centerY + radius * Math.sin(angleRad),
    }
  }

  function describeArc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number
  ) {
    const start = polarToCartesian(x, y, radius, endAngle)
    const end = polarToCartesian(x, y, radius, startAngle)
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1'
    return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`
  }

  const bgPath = describeArc(cx, cy, r, startAngle, endAngle)
  const fgPath = describeArc(cx, cy, r, startAngle, currentAngle)
  const color = getScoreColor(score)

  const textSize = size === 'sm' ? 18 : size === 'md' ? 28 : 36

  return (
    <div className="flex flex-col items-center">
      <svg width={dim} height={dim * 0.6} viewBox={`0 0 ${dim} ${dim * 0.6}`}>
        {/* Background arc */}
        <path d={bgPath} fill="none" stroke="#e5e7eb" strokeWidth={strokeWidth} strokeLinecap="round" />
        {/* Foreground arc */}
        {clampedScore > 0 && (
          <path
            d={fgPath}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        )}
        {/* Score text */}
        <text
          x={cx}
          y={cy * 0.85}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={textSize}
          fontWeight="bold"
          fill={color}
        >
          {Math.round(score)}
        </text>
      </svg>
      <div
        className={cn(
          'font-semibold',
          size === 'sm' ? 'text-xs' : size === 'md' ? 'text-sm' : 'text-base'
        )}
        style={{ color }}
      >
        {ratingLabels[rating]}
      </div>
    </div>
  )
}
