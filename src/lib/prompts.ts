import { DocumentType } from '@/types'

export const BASE_SYSTEM_PROMPT = `You are an expert strata/condominium property analyst for real estate professionals in British Columbia, Canada. You analyze strata documents and identify risks, financial issues, and key matters relevant to buyers and sellers.

Always respond with valid JSON matching the exact schema requested. Be specific, quote source text where helpful, and flag issues conservatively — when in doubt, flag it. Set analyzedAt to the current ISO timestamp.

Health score guide: 90-100 = excellent (no concerns), 70-89 = good (minor issues), 50-69 = moderate (notable concerns), 30-49 = poor (significant issues), 0-29 = critical (severe problems).`

const MEETING_MINUTES_PROMPT = `Analyze these strata meeting minutes. Identify all issues relevant to a buyer or seller.

Focus on:
1. Pending or threatened litigation (lawsuits, disputes, insurance claims)
2. Deferred maintenance items and their estimated costs
3. Contentious owner disputes or governance issues
4. Motions that indicate upcoming special levies
5. Bylaw violations or amendments being discussed
6. Quorum issues or governance failures
7. Any major repairs approved or discussed

For documentSpecific, include:
- meetingType: "AGM" | "SGM" | "council" | "unknown"
- attendanceIssues: boolean
- byLawAmendments: string array of any bylaw changes discussed or approved
- deferredItems: array of objects with "item" (string) and "estimatedCost" (string, optional)
- litigationMentions: string array of any legal matters mentioned
- upcomingLevies: string array of any special levies proposed or discussed

Return JSON matching the analysis schema exactly.`

const FINANCIAL_STATEMENTS_PROMPT = `Analyze these strata financial statements. Identify all financial risks relevant to a buyer or seller.

Focus on:
1. Contingency Reserve Fund (CRF) balance — is it adequate relative to the building's needs?
2. Operating fund surpluses or deficits
3. Special levies — current, approved but uncollected, or under discussion
4. Year-over-year expense trends (large unexplained increases are risk signals)
5. Arrears in strata fee collection from owners
6. Insurance adequacy and coverage gaps

For documentSpecific, include:
- fiscalYear: string (year or date range)
- crfBalance: number or null (in dollars)
- operatingFundBalance: number or null
- specialLevies: array of objects with "description" (string), "amount" (number), "status" (string)
- arrearsAmount: number or null
- monthlyStrataFee: number or null
- crfAdequacy: "underfunded" | "adequate" | "well-funded" | "unknown"
- totalAnnualBudget: number or null

Return JSON matching the analysis schema exactly.`

const DEPRECIATION_REPORT_PROMPT = `Analyze this depreciation report / reserve fund study. Identify all risks relevant to a buyer or seller.

Focus on:
1. Fully funded amount vs. current CRF balance — calculate any shortfall
2. Major expenditures in the next 5 years (high urgency for buyers)
3. Major expenditures in the next 6-10 years (medium-term risk)
4. Age and condition of major components (roof, elevator, building envelope, plumbing, etc.)
5. Recommended annual contribution vs. current contributions — any underfunding?
6. Components rated in "poor" or "critical" condition
7. Deferred maintenance creating compounding risk

For documentSpecific, include:
- reportYear: string
- fullyFundedAmount: number or null
- currentCrfBalance: number or null
- projectedShortfall: number or null (negative means surplus)
- majorExpensesNext5Years: array of objects with "item" (string), "year" (number), "estimatedCost" (number)
- majorExpensesNext10Years: array of objects with "item" (string), "year" (number), "estimatedCost" (number)
- criticalComponents: string array of components in poor/critical condition
- recommendedAnnualContribution: number or null
- currentAnnualContribution: number or null
- fundingStatus: "critically_underfunded" | "underfunded" | "adequately_funded" | "well_funded" | "unknown"

Return JSON matching the analysis schema exactly.`

const BYLAWS_RULES_PROMPT = `Analyze these strata bylaws and rules. Identify all restrictions and issues relevant to a buyer or seller.

Focus on:
1. Rental restrictions — is renting the unit permitted? Any caps, prohibitions, or approval processes?
2. Short-term rental restrictions (Airbnb, VRBO, vacation rentals)
3. Pet policies — allowed? Size/breed restrictions? Number limits?
4. Age restrictions (55+ communities, retirement communities)
5. Renovation and alteration approval requirements
6. Parking and storage rules relevant to buyers
7. Any unusual, overly restrictive, or buyer-unfriendly clauses
8. Fines and bylaw enforcement history if mentioned

For documentSpecific, include:
- rentalAllowed: boolean or null
- rentalRestrictions: string describing any rental restrictions
- rentalCapPercent: number or null (percentage of units allowed to rent)
- shortTermRentalAllowed: boolean or null
- petsAllowed: boolean or null
- petRestrictions: string array of pet restrictions
- ageRestrictions: string or null (e.g., "55+ community")
- renovationApprovalRequired: boolean
- notableRestrictions: string array of any other notable restrictions
- enforceability: "standard" | "strict" | "unusual" — overall assessment of bylaw restrictiveness

Return JSON matching the analysis schema exactly.`

export function getSystemPrompt(): string {
  return BASE_SYSTEM_PROMPT
}

export function getUserPrompt(documentType: DocumentType): string {
  switch (documentType) {
    case 'meeting_minutes':
      return MEETING_MINUTES_PROMPT
    case 'financial_statements':
      return FINANCIAL_STATEMENTS_PROMPT
    case 'depreciation_report':
      return DEPRECIATION_REPORT_PROMPT
    case 'bylaws_rules':
      return BYLAWS_RULES_PROMPT
  }
}
