import { describe, it, expect } from 'vitest'
import { classifyDocument } from '../document-classifier'

describe('classifyDocument', () => {
  // ─── Filename-only classification ────────────────────────────────────────

  describe('filename classification', () => {
    it('detects meeting minutes from filename', () => {
      const { documentType, confidence } = classifyDocument('2024 AGM Minutes.pdf')
      expect(documentType).toBe('meeting_minutes')
      expect(confidence).not.toBe('low')
    })

    it('detects financial statements from filename', () => {
      const { documentType } = classifyDocument('Financial Statements 2023.pdf')
      expect(documentType).toBe('financial_statements')
    })

    it('detects depreciation report from filename', () => {
      const { documentType } = classifyDocument('Depreciation Report 2024.pdf')
      expect(documentType).toBe('depreciation_report')
    })

    it('detects bylaws from filename', () => {
      const { documentType } = classifyDocument('Strata Bylaws and Rules.pdf')
      expect(documentType).toBe('bylaws_rules')
    })

    it('detects reserve fund study from filename', () => {
      const { documentType } = classifyDocument('Reserve Fund Study 2023.pdf')
      expect(documentType).toBe('depreciation_report')
    })

    it('is case-insensitive for filenames', () => {
      const { documentType } = classifyDocument('ANNUAL GENERAL MEETING MINUTES.PDF')
      expect(documentType).toBe('meeting_minutes')
    })
  })

  // ─── Text-assisted classification ────────────────────────────────────────

  describe('text-assisted classification', () => {
    it('uses text sample to confirm meeting minutes', () => {
      const text = `MINUTES OF THE ANNUAL GENERAL MEETING
        Quorum was established with 12 owners in attendance.
        Motion to approve budget: Moved, seconded, and carried.
        New business: deferred maintenance on roof discussed.`
      const { documentType, confidence } = classifyDocument('minutes.pdf', text)
      expect(documentType).toBe('meeting_minutes')
      expect(confidence).toBe('high')
    })

    it('uses text sample to confirm financial statements', () => {
      const text = `FINANCIAL STATEMENTS — FISCAL YEAR 2023
        Contingency Reserve Fund balance: $245,000
        Operating Fund surplus: $12,400
        Monthly strata fee: $450
        Arrears outstanding: $3,200`
      const { documentType, confidence } = classifyDocument('financials.pdf', text)
      expect(documentType).toBe('financial_statements')
      expect(confidence).toBe('high')
    })

    it('uses text sample to confirm depreciation report', () => {
      const text = `DEPRECIATION REPORT — RESERVE FUND STUDY
        Fully funded amount: $1,200,000
        Current CRF balance: $780,000
        Projected shortfall: $420,000
        Remaining useful life of roof: 8 years
        Recommended annual contribution: $95,000`
      const { documentType, confidence } = classifyDocument('report.pdf', text)
      expect(documentType).toBe('depreciation_report')
      expect(confidence).toBe('high')
    })

    it('uses text sample to confirm bylaws', () => {
      const text = `STRATA BYLAWS AND RULES
        Bylaw 14: Rental restrictions apply. No short-term rental (Airbnb) permitted.
        Bylaw 15: Pets allowed subject to the following restrictions.
        Strata Property Act Schedule of Rules.
        Fines for bylaw violations: $200 first offence.`
      const { documentType, confidence } = classifyDocument('bylaws.pdf', text)
      expect(documentType).toBe('bylaws_rules')
      expect(confidence).toBe('high')
    })

    it('text overrides ambiguous filename', () => {
      // Generic filename, but clear financial content
      const text = `Balance sheet as at December 31, 2023.
        Operating fund: $34,000. Contingency reserve fund: $198,000.
        Strata fee revenue: $520,000. Total expenditure: $498,000.`
      const { documentType } = classifyDocument('document.pdf', text)
      expect(documentType).toBe('financial_statements')
    })
  })

  // ─── Confidence levels ────────────────────────────────────────────────────

  describe('confidence levels', () => {
    it('returns low confidence for unrecognized file', () => {
      const { confidence } = classifyDocument('scan001.pdf', '')
      expect(confidence).toBe('low')
    })

    it('returns high confidence for strong filename + matching text', () => {
      const { confidence } = classifyDocument(
        'AGM Minutes 2024.pdf',
        'Minutes of the annual general meeting. Quorum established. Motion carried. Seconded.'
      )
      expect(confidence).toBe('high')
    })
  })

  // ─── Edge cases ───────────────────────────────────────────────────────────

  describe('edge cases', () => {
    it('falls back to meeting_minutes when score is zero', () => {
      const { documentType, confidence } = classifyDocument('scan001.pdf', '')
      expect(documentType).toBe('meeting_minutes')
      expect(confidence).toBe('low')
    })

    it('handles empty string inputs without throwing', () => {
      expect(() => classifyDocument('', '')).not.toThrow()
    })

    it('does not exceed cap of 3 hits per keyword', () => {
      // Repeating a keyword 10 times should cap at 3, not inflate the score
      const text = Array(10).fill('quorum').join(' ')
      const { documentType } = classifyDocument('doc.pdf', text)
      expect(documentType).toBe('meeting_minutes')
    })

    it('weights filename 3x over text', () => {
      // Filename says "bylaws" but text has some financial keywords
      // Filename weight should win for strong filename keywords
      const text = 'budget revenue expenditure strata fee'
      const { documentType } = classifyDocument('Bylaws and Rules.pdf', text)
      expect(documentType).toBe('bylaws_rules')
    })
  })
})
