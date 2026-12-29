import type { AnalysisResult } from '@/types'
import type { AnalyzedDocument } from '../report'

/** An analyzed document for tests. Its id and name are the given name. */
export function analyzedDoc(
  name: string,
  documentType: AnalyzedDocument['documentType'],
  analysis: Partial<AnalysisResult> = {}
): AnalyzedDocument {
  return {
    id: name,
    propertyId: 'p1',
    name,
    documentType,
    status: 'complete',
    uploadedAt: '2026-12-02T18:00:00.000Z',
    fileSize: 1,
    analysis: {
      healthScore: 60,
      healthRating: 'moderate',
      executiveSummary: '',
      riskFlags: [],
      keyFindings: [],
      documentSpecific: {},
      recommendedActions: [],
      analyzedAt: '2026-12-02T18:30:00.000Z',
      ...analysis,
    },
  }
}
