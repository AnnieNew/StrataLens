# StrataLens

A web app for real estate agents to upload, organize, and AI-analyze strata documents when buying or selling strata properties in British Columbia.

---

## Getting Started

```bash
# Install dependencies
npm install

# Add your Anthropic API key
echo "ANTHROPIC_API_KEY=sk-ant-..." >> .env.local

# Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Features

### 1. Property Management
- Create named properties (e.g. "123 Main St Unit 4B") to group related documents
- Dashboard shows all properties with at-a-glance health score, document count, and in-progress analysis badges
- Edit property name or delete property (with confirmation) from the property detail page
- All data stored in browser `localStorage` — no account or login required

### 2. PDF Upload & Parsing
- Drag-and-drop or file-picker upload; PDF only, 50 MB limit
- Duplicate file detection (same filename per property)
- User selects document type before upload:
  - Meeting Minutes
  - Financial Statements
  - Depreciation Report
  - Bylaws & Rules
- Multiple files can be uploaded and analyzed in one session
- Upload progress tracked per file; status shown as uploading → analyzing → complete / error

### 3. AI Analysis (Claude claude-sonnet-4-6)
- Each document is sent to the Claude API and analyzed according to its type
- **Hybrid PDF strategy:**
  - Short PDFs (≤20 estimated pages): sent as native Claude PDF document blocks (base64) — preserves layout, handles scanned PDFs
  - Long PDFs (>20 pages): text extracted with `unpdf`, then pre-processed before sending
- **Text pre-processing pipeline** (large docs only):
  - Cleans noise: strips page numbers, repeated headers, excess whitespace
  - Extracts relevant sections: scores lines by document-type keywords; keeps ±10-line windows around matches + document header; inserts `[...]` markers for omitted gaps
  - Hard cap at 80k characters (~20k tokens) to control cost and latency
- **Timeout handling:** 90-second client-side abort + 80-second server-side Claude API timeout; stuck analyses surface a clear error instead of spinning indefinitely
- Structured JSON output validated with Zod before saving

#### Analysis output per document
| Field | Description |
|---|---|
| Health Score | 0–100 numeric score |
| Health Rating | critical / poor / moderate / good / excellent |
| Executive Summary | 2–4 sentence overview |
| Risk Flags | Severity (critical/high/medium/low) + category + description + source quote + recommendation |
| Key Findings | Bullet list of the most important facts |
| Document-Specific Data | Type-specific structured fields (see below) |
| Recommended Actions | Prioritized action items for the agent/buyer |

#### Document-type-specific fields
| Type | Extracted fields |
|---|---|
| Meeting Minutes | Meeting type, attendance issues, litigation mentions, upcoming special levies, deferred maintenance items, bylaw amendments |
| Financial Statements | CRF balance, operating fund, monthly strata fee, arrears, special levies, CRF adequacy rating |
| Depreciation Report | Fully funded amount, current CRF, projected shortfall/surplus, major expenses next 5 years, major expenses next 6–10 years, critical components, recommended annual contribution, funding status |
| Bylaws & Rules | Rental allowed, rental restrictions, rental cap %, short-term rental (Airbnb) allowed, pets allowed, pet restrictions, age restrictions, renovation approval required, notable restrictions |

### 4. Analysis Display
- **Health Score Gauge:** SVG half-circle arc with color bands (green ≥70, yellow ≥50, orange ≥30, red <30)
- **Risk Flag List:** sorted by severity (critical → low); color-coded cards with source text quotes and recommendations
- **Key Findings & Recommended Actions:** bulleted lists
- **Document-Specific Panel:** type-aware structured view (financial tables, levy cards, expense timelines, restriction badges)

### 5. Document Organization
- All documents listed per property with status badges
- Click any completed document to view its full analysis
- Delete documents with confirmation
- Documents persist across browser sessions via `localStorage`

### 6. Shareable Reports
- `/properties/[propertyId]/report` generates a printable report for the whole property
- Consolidated risk matrix across all analyzed documents
- Per-document sections with health scores and key findings
- **Print to PDF:** `react-to-print` targets the report view; navbar and buttons hidden via `@media print`
- **Copy Link:** copies the report URL to clipboard (note: data lives in localStorage — same browser only)
- Disclaimer footer included on all printed reports

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14 (App Router) + TypeScript |
| Styling | Tailwind CSS |
| AI | Anthropic Claude claude-sonnet-4-6 via `@anthropic-ai/sdk` |
| PDF parsing | `unpdf` (server-side) |
| Storage | Browser `localStorage` (no database) |
| Print | `react-to-print` |
| Schema validation | Zod |

---

## Project Structure

```
src/
├── app/
│   ├── page.tsx                              # Dashboard — property list
│   ├── properties/[propertyId]/
│   │   ├── page.tsx                          # Property detail + document list
│   │   ├── upload/page.tsx                   # Upload + analysis page
│   │   └── report/page.tsx                   # Printable report
│   ├── documents/[documentId]/page.tsx       # Single document analysis view
│   └── api/analyze/route.ts                  # Claude analysis API endpoint
├── components/
│   ├── ui/                                   # Button, Card, Badge, Modal, Spinner, Toast
│   ├── layout/                               # Navbar
│   ├── property/                             # PropertyCard, CreatePropertyModal
│   ├── documents/                            # DocumentList, DocumentCard, DocumentStatusBadge
│   ├── upload/                               # DropZone, DocumentTypeSelector
│   ├── analysis/                             # AnalysisDashboard, HealthScoreGauge,
│   │                                         #   RiskFlagList, DocumentTypeView
│   └── report/                               # ReportView + sub-components
├── hooks/
│   ├── useProperties.ts
│   ├── useDocuments.ts
│   └── useAnalysis.ts                        # Streaming analysis + timeout handling
└── lib/
    ├── storage.ts                            # localStorage CRUD
    ├── pdf-parser.ts                         # Text extraction + base64 encoding
    ├── text-processor.ts                     # Clean + keyword-filter extracted text
    ├── claude.ts                             # Anthropic client singleton
    ├── prompts.ts                            # Document-type-specific analysis prompts
    ├── analysis-schema.ts                    # Zod schema for AI output
    └── utils.ts                              # Helpers (cn, formatDate, formatFileSize…)
```

---

## Known Limitations (MVP)

- **localStorage only** — data does not sync across devices or browsers; clearing browser data loses everything
- **Share link** — report URL only works in the same browser where documents were analyzed
- **No auth** — anyone with access to the browser can see all properties
- **PDF quality** — scanned PDFs with no text layer may produce incomplete analysis (Claude handles these via native PDF blocks but OCR quality varies)
