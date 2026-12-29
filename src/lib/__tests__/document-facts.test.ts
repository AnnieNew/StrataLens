import { describe, it, expect } from 'vitest'
import { getDocumentFacts, getOutdatedBylaws } from '../document-facts'

describe('getDocumentFacts', () => {
  it('returns null for analyses made before these details were collected', () => {
    expect(getDocumentFacts({ meetingType: 'AGM' })).toBeNull()
  })

  it('reads the details and turns nulls into missing values', () => {
    expect(
      getDocumentFacts({
        documentDate: null,
        insuranceDetails: [{ item: 'Water damage deductible', amount: '$250,000', page: 3 }],
        parkingStorage: [{ item: 'Stall 14 is limited common property', page: null }],
        reportMentions: [{ report: 'depreciation_report', status: 'planned', date: null, page: 2 }],
      })
    ).toEqual({
      documentDate: undefined,
      insurance: [{ item: 'Water damage deductible', amount: '$250,000', page: 3 }],
      parkingStorage: [{ item: 'Stall 14 is limited common property', page: undefined }],
      reports: [{ report: 'depreciation_report', status: 'planned', date: undefined, page: 2 }],
    })
  })
})

describe('getOutdatedBylaws', () => {
  it('reads rental bans and caps from older analyses as outdated', () => {
    expect(getOutdatedBylaws({ rentalAllowed: false, rentalRestrictions: 'No rentals.' })).toEqual(['No rentals.'])
    expect(getOutdatedBylaws({ rentalAllowed: true, rentalCapPercent: 20, rentalRestrictions: '' })).toEqual([
      'Rentals limited to 20% of units',
    ])
    expect(getOutdatedBylaws({ rentalAllowed: true, rentalCapPercent: null, rentalRestrictions: 'None' })).toEqual([])
  })

  it('uses the list from newer analyses', () => {
    expect(getOutdatedBylaws({ outdatedBylaws: ['19+ age limit'] })).toEqual(['19+ age limit'])
  })
})
