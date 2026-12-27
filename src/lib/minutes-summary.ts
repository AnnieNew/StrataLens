import { RiskCategory, RiskSeverity } from '@/types'
import type { AnalyzedDocument } from './report'

/** One thing the minutes mention. Only risk flags have a severity and a page. */
export interface MinutesItem {
  docName: string
  text: string
  title?: string
  severity?: RiskSeverity
  page?: number
  sourceText?: string
}

export interface MinutesTopic {
  title: string
  items: MinutesItem[]
}

export interface MinutesSummary {
  docCount: number
  topics: MinutesTopic[]
}

/** Topics in the order they are shown, roughly by how much they can cost a buyer */
const TOPICS: [category: RiskCategory, title: string][] = [
  ['special_levy', 'Special levies'],
  ['deferred_maintenance', 'Repairs and maintenance'],
  ['insurance', 'Insurance'],
  ['litigation', 'Legal disputes'],
  ['financial_health', 'Finances'],
  ['bylaw_restriction', 'Bylaws and restrictions'],
  ['parking_storage', 'Parking and storage'],
  ['governance', 'How the strata is run'],
  ['other', 'Other points'],
]

const SEVERITY_ORDER: RiskSeverity[] = ['critical', 'high', 'medium', 'low']

const numbersIn = (text: string): string[] =>
  (text.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/,/g, '').replace(/\.+$/, ''))
const wordsIn = (text: string): string[] => text.toLowerCase().match(/\p{L}{4,}/gu) ?? []

/**
 * The analysis often repeats a risk flag as a list item. Treat text as a repeat only
 * when one earlier entry has all of its numbers and nearly all of its words, so no fact gets lost.
 */
function isRepeat(text: string, earlier: string[]): boolean {
  const words = wordsIn(text)
  const numbers = numbersIn(text)
  return earlier.some((other) => {
    if (other.trim().toLowerCase() === text.trim().toLowerCase()) return true
    if (words.length === 0) return false
    const otherWords = new Set(wordsIn(other))
    const otherNumbers = new Set(numbersIn(other))
    const shared = words.filter((w) => otherWords.has(w)).length
    return shared / words.length >= 0.8 && numbers.every((n) => otherNumbers.has(n))
  })
}

function listItems(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((entry: unknown) => {
      if (typeof entry !== 'object' || entry === null) return String(entry ?? '')
      const { item, estimatedCost } = entry as Record<string, unknown>
      return estimatedCost ? `${String(item ?? '')} (${String(estimatedCost)})` : String(item ?? '')
    })
    .filter((text) => text.trim() !== '')
}

/** Group what all the meeting minutes mention by topic. Null when there are no minutes. */
export function buildMinutesSummary(analyzedDocs: AnalyzedDocument[]): MinutesSummary | null {
  const minutes = analyzedDocs.filter((doc) => doc.documentType === 'meeting_minutes')
  if (minutes.length === 0) return null

  const byCategory = new Map<RiskCategory, MinutesItem[]>(TOPICS.map(([category]) => [category, []]))

  for (const { name: docName, analysis } of minutes) {
    const seen: string[] = []
    for (const flag of analysis.riskFlags) {
      byCategory.get(flag.category)?.push({
        docName,
        title: flag.title,
        text: flag.description,
        severity: flag.severity,
        page: flag.sourcePage ?? undefined,
        sourceText: flag.sourceText || undefined,
      })
      seen.push([flag.title, flag.description, flag.sourceText].filter(Boolean).join(' '))
    }

    const specific = analysis.documentSpecific
    const others: [RiskCategory, string[]][] = [
      ['special_levy', listItems(specific.upcomingLevies)],
      ['deferred_maintenance', listItems(specific.deferredItems)],
      ['litigation', listItems(specific.litigationMentions)],
      ['bylaw_restriction', listItems(specific.byLawAmendments)],
    ]
    for (const [category, texts] of others) {
      for (const text of texts) {
        if (isRepeat(text, seen)) continue
        byCategory.get(category)?.push({ docName, text })
        seen.push(text)
      }
    }
  }

  const rank = (item: MinutesItem) =>
    item.severity ? SEVERITY_ORDER.indexOf(item.severity) : SEVERITY_ORDER.length

  return {
    docCount: minutes.length,
    topics: TOPICS.map(([category, title]) => ({
      title,
      items: [...(byCategory.get(category) ?? [])].sort((a, b) => rank(a) - rank(b)),
    })).filter((topic) => topic.items.length > 0),
  }
}
