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

### Putting it online

Any Node host works (`npm run build`, then `npm start`). Set these on the host, never in the code:

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Pays for the analyses. Also set a spending limit on the Claude account. |
| `ACCESS_PASSWORD` | Shared password for everyone who tries the app. In production, nobody gets in without it. Changing it signs everyone out. |
| `DAILY_REQUEST_LIMIT` | Optional. Analyses and cross-file checks per day for all users together (default 100, resets at midnight in Vancouver). |

`npm run dev` asks for no password unless `ACCESS_PASSWORD` is set.

---

## Features

### 1. Property Management
- Create named properties (e.g. "123 Main St Unit 4B") to group related documents
- Dashboard shows all properties with at-a-glance health score, document count, and in-progress analysis badges
- Edit property name or delete property (with confirmation) from the property detail page
- All data stored in browser `localStorage` — no account or login required

### 2. PDF Upload & Parsing
- Drag-and-drop or picker upload of files or a whole folder, subfolders included; PDF only, 50 MB limit per file
- Duplicate file detection (same filename per property)
- User selects document type before upload:
  - Meeting Minutes
  - Financial Statements
  - Depreciation Report
  - Bylaws & Rules
- Multiple files can be uploaded and analyzed in one session, three at a time; failed files can be retried
- Files already analyzed for the property (same name and size) are skipped, so a folder can be added again when it has new files
- Upload progress tracked per file; status shown as uploading → analyzing → complete / error

### 3. AI Analysis (Claude)
Each document goes through three steps, so that Claude only reads what it needs:

1. **Extract the text (no AI):** `unpdf` reads the text of every page. Pages without usable text (scans, photos) and pages that look like tables (up to 20 per document) are sent as original PDF pages, because plain text would lose their content or columns. Everything else is sent as text.
2. **Pick the relevant pages (`claude-haiku-5-5`):** only for documents over 80,000 characters (roughly 40 pages). Haiku returns page numbers and never rewrites anything. The first two pages and all scans are always kept. If this step fails, every page is kept. Skipped pages are listed on the analysis page.
3. **Analyze (`claude-sonnet-5-6`):** reads the chosen pages word for word, tagged with their page numbers, and returns the analysis. Risk flags quote the document and give the page.

- If text extraction fails, the whole PDF is sent.
- **Timeouts:** 30 seconds to pick pages, 130 seconds to analyze, 175 seconds overall in the browser
- Token use for each step is written to the server log (`[analyze] ...`)
- Structured JSON output validated with Zod before saving

#### Analysis output per document
| Field | Description |
|---|---|
| Health Score | 0–100 numeric score |
| Health Rating | critical / poor / moderate / good / excellent |
| Executive Summary | At most 2 sentences |
| Risk Flags | Severity (critical/high/medium/low) + category + description + short source quote with page number. Minor points of one category are combined into one low-severity flag |
| Document-Specific Data | Type-specific structured fields (see below) |

The app raises risks and gives no advice or next steps: the agent decides what to do. Analyses saved before this change still hold recommendations and key findings, which are no longer shown.

#### Document-type-specific fields
| Type | Extracted fields |
|---|---|
| Meeting Minutes | Meeting type, attendance issues, litigation mentions, upcoming special levies, deferred maintenance items, bylaw amendments |
| Financial Statements | CRF balance, operating fund, monthly strata fee, arrears, special levies, CRF adequacy rating |
| Depreciation Report | Fully funded amount, current CRF, projected shortfall/surplus, major expenses next 5 years, major expenses next 6–10 years, critical components, recommended annual contribution, funding status |
| Bylaws & Rules | Short-term rental (Airbnb) allowed, pets allowed, pet restrictions, 55+ age restriction, renovation approval required, notable restrictions, bylaws BC law has made invalid |
| Every type | Document date, insurance details and deductibles, parking and storage rights, mentions of the depreciation and electrical planning reports |

The prompt carries the BC rules that decide what counts as a problem, such as long-term rental bans being invalid since November 24, 2022. They are in `BASE_SYSTEM_PROMPT` in `prompts.ts`, and the report deadlines are in `document-checklist.ts`. Check both when the law changes.

### 4. Analysis Display
- **Health Score Gauge:** SVG half-circle arc with color bands (green ≥70, yellow ≥50, orange ≥30, red <30)
- **Risk Flag List:** sorted by severity (critical → low); color-coded cards with source text quotes
- **Document-Specific Panel:** type-aware structured view (financial tables, levy cards, expense timelines, restriction badges)

### 5. Document Organization
- All documents listed per property with status badges
- Click any completed document to view its full analysis
- Delete documents with confirmation
- Documents persist across browser sessions via `localStorage`

### 6. Shareable Reports
- `/properties/[propertyId]/report` generates a printable report for the whole property
- Starts with what the meeting minutes mention, grouped by topic (levies, repairs, legal disputes, ...), with the file and, for risk flags, the severity and page
- **Seen in more than one document:** `/api/compare` sends short notes from each analysis (never the PDFs) to `claude-sonnet-5-6`, which finds the same matter across files. Runs by itself when the report opens with two or more analyzed files, and again only after the files change. The result is saved with the property.
- **Missing or outdated documents:** lists missing document types, old reports and minutes, and missing insurance or parking details. No AI call.
- Risks from the files other than minutes, most severe first, with minor ones on one line each. Every risk appears once in the report.
- Each file's score, summary and key numbers, with a link to its full details
- **Print to PDF:** `react-to-print` targets the report view; navbar and buttons hidden via `@media print`
- **Export to Excel:** downloads an `.xlsx` workbook, built in the browser with `write-excel-file`. Sheets:
  - **Report:** the whole report on one sheet; the other sheets repeat it as tables to sort and filter
  - **Files:** every uploaded file with its status, type, dates, score, and any pages left out of the analysis
  - **Risks:** every risk flag with its source file, page, and quote
  - **Document details:** the type-specific fields, with amounts as numbers
- **Copy Link:** copies the report URL to clipboard (note: data lives in localStorage — same browser only)
- Disclaimer footer included on all printed reports

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + TypeScript |
| Styling | Tailwind CSS |
| AI | Claude Sonnet 5.6 and Haiku 5.5 via `@anthropic-ai/sdk` |
| PDF parsing | `unpdf` and `pdf-lib` (server-side) |
| Storage | Browser `localStorage` (no database) |
| Print | `react-to-print` |
| Excel export | `write-excel-file` |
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
│   ├── api/analyze/route.ts                  # Claude analysis API endpoint
│   └── api/compare/route.ts                  # Finds the same matter across a property's files
├── components/
│   ├── ui/                                   # Button, Card, Badge, Modal, Spinner, Toast
│   ├── layout/                               # Navbar
│   ├── property/                             # PropertyCard, CreatePropertyModal
│   ├── documents/                            # DocumentList, DocumentCard, DocumentStatusBadge
│   ├── upload/                               # DropZone, DocumentTypeSelector
│   ├── analysis/                             # AnalysisDashboard, HealthScoreGauge,
│   │                                         #   RiskFlagList, DocumentTypeView, and the report's sections
│   └── report/                               # ReportView + sub-components
├── hooks/
│   ├── useProperties.ts
│   ├── useDocuments.ts
│   └── useAnalysis.ts                        # Streaming analysis + timeout handling
└── lib/
    ├── storage.ts                            # localStorage CRUD
    ├── pdf-parser.ts                         # Text extraction, page copying, base64 encoding
    ├── text-processor.ts                     # Clean text; spot scans and tables
    ├── page-selector.ts                      # Haiku picks pages of long documents
    ├── document-content.ts                   # Builds the text + PDF pages sent to Claude
    ├── claude.ts                             # Anthropic client singleton
    ├── prompts.ts                            # Document-type-specific analysis prompts
    ├── analysis-schema.ts                    # Zod schemas for AI output
    ├── cross-file.ts                         # Notes sent to /api/compare and how its reply is read
    ├── document-facts.ts                     # Insurance, parking and report details of any document
    ├── document-checklist.ts                 # Missing or outdated documents
    ├── key-numbers.ts                        # The few facts per file that the report shows
    ├── report.ts                             # Combines a property's analyses for the report
    ├── excel-export.ts                       # Excel version of the report
    └── utils.ts                              # Helpers (cn, formatDate, formatFileSize…)
```

---

## Known Limitations (MVP)

- **localStorage only** — data does not sync across devices or browsers; clearing browser data loses everything
- **Share link** — report URL only works in the same browser where documents were analyzed
- **No accounts** — everyone uses one shared password, and anyone with access to the browser can see all properties
- **Daily limit** — counted in the server's memory, so a restart starts it again
- **PDF quality** — scanned PDFs with no text layer may produce incomplete analysis (Claude handles these via native PDF blocks but OCR quality varies)
