# AI-powered client brief to Jira ticket generator
_Exported on 5/13/2026 at 16:46:07 GMT+5 from Cursor (2.4.35)_

---

**User**

You are working inside an existing full-stack monorepo:

Backend: NestJS (TypeScript)
Frontend: React + TypeScript
No authentication required
No database in Phase 1 (use in-memory storage only)

We are building an AI-Powered Client Brief → Jira Ticket Generator System.

🎯 GOAL

Build a system that converts unstructured client requirements into:

Structured, developer-ready task breakdowns
Jira-style tickets (Epic → Stories → Tasks → Subtasks)
DOCX downloadable output

The system MUST:

NEVER assume missing information
Always detect ambiguity
Always ask clarifying questions when needed
Work in iterative loops until requirements are complete
🧠 CORE FLOW
Step 1: Input

User can:

Paste raw text
Upload .docx or .txt file

Backend converts everything into a normalized string:
RequirementText

Step 2: Requirement Parsing (OpenAI gpt-4.1-mini)

Convert input into structured JSON:

features
actors
goals
constraints
missing_information
Step 3: Ambiguity Detection

LLM must identify:

unclear requirements
missing details
assumptions risks

It must output:

list of questions

Each question must include:

question text
multiple choice options
allow custom answer flag

IMPORTANT:
Do NOT proceed if ambiguity exists.

Step 4: Clarification Loop (Iterative)

Frontend displays questions.

User answers them.

Backend:

updates session state
re-runs ambiguity detection
repeats until no missing info remains
Step 5: Final Jira Generation

Once requirements are complete, generate:

EPIC
STORIES
TASKS
SUBTASKS

Output must be structured and clean.

Step 6: DOCX Export

Final output must be downloadable as DOCX file.

🏗️ BACKEND ARCHITECTURE (NESTJS)

Create modular structure:

1. input-module
text input handler
file upload (multer)
docx parsing (mammoth)
2. llm-module

Handles all OpenAI calls:

parseRequirements()
detectAmbiguities()
refineRequirements()
generateJiraTickets()
3. session-module (IMPORTANT)

Use in-memory storage only:

Map<string, RequirementSession>

Session structure:

rawInput
parsedData
questions
answers
status: "collecting" | "clarifying" | "ready" | "done"
4. workflow-module

Orchestrates full pipeline:

parse → detect → clarify → finalize
🌐 API ENDPOINTS
1. Upload input

POST /input/upload

returns sessionId + normalized text
2. Start processing

POST /session/:id/process

returns parsed data + questions
3. Submit answer

POST /session/:id/answer
Body:

questionId
answer

Returns:

updated questions OR ready state
4. Get final output

GET /session/:id/final

returns Jira structured output
5. Export DOCX

GET /session/:id/export-docx

returns downloadable file
🎨 FRONTEND (REACT)

Build in phases:

Page 1: Input
text area
file upload
submit button
Page 2: Clarification UI
list of questions
multiple choice buttons
custom input option
chat-style interaction
Page 3: Review
structured requirement summary
editable view
Page 4: Jira Output
Epic → Stories → Tasks tree view
export button
🧠 LLM RULES (CRITICAL)

Every OpenAI prompt must enforce:

NEVER assume missing information
If unclear → ask questions
Output must be STRICT JSON only
No extra explanation text
🔁 DEVELOPMENT PLAN (DO STEP BY STEP, DO NOT SKIP)

We will build and test incrementally:

STEP 1

Implement input module (text only first)

TEST: ensure backend receives and normalizes input

STEP 2

Integrate OpenAI parsing

TEST: raw input → structured JSON output

STEP 3

Implement ambiguity detection

TEST: system generates clarifying questions

STEP 4

Implement in-memory session store

TEST: session state persists across API calls

STEP 5

Implement clarification loop API

TEST: question → answer → update cycle works

STEP 6

Generate Jira tickets

TEST: structured output is correct

STEP 7

Build React UI end-to-end flow

TEST full system works

STEP 8

Add DOCX export

TEST file downloads correctly

⚠️ CONSTRAINTS
No authentication
No database (Phase 1 only)
No assumptions from AI
Must be fully iterative (question-answer loop)
Must be modular and testable step-by-step
Avoid over-engineering
🧭 IMPORTANT RULE

Always implement the smallest working version first, test it, then extend.

Do not proceed to next step without validation.

---

**Cursor**

Exploring the monorepo to see what's implemented and drafting a phased plan aligned with your spec.



Noting the template requires `DATABASE_URL` and connects Prisma on startup — we'll address that for a true Phase 1 “no DB” dev experience.



---

**User**

Implement the plan as specified, it is attached for your reference. Do NOT edit the plan file itself.

To-do's from the plan have already been created. Do not create them again. Mark them as in_progress as you work, starting with the first one. Don't stop until you have completed all the to-dos.

---

**Cursor**

Implementing the plan end-to-end: starting with the optional Prisma gate, then backend modules, then the React flow and DOCX export.



Implementing the Prisma gate, then building session, input, LLM, and workflow modules.



Removing `@Global()` from the session module and importing it explicitly for clearer module boundaries.



Adding `clarificationLog` to session types and implementing the workflow service, DOCX helper, and controller.



Implementing frontend pages, `briefApi` service, and routes.



Here is what was implemented and how it fits together.

### Backend (NestJS)

- **`ENABLE_PRISMA`** (default `true`): set to `false` in [backend/src/app.module.ts](backend/src/app.module.ts) to skip **Prisma** and **User** modules so the API can run with only **`OPENAI_API_KEY`** and in-memory brief sessions (verified with a local boot + JSON upload).
- **Config** [backend/src/config/configuration.ts](backend/src/config/configuration.ts): `enablePrisma`, `openaiApiKey`, `openaiModel`.
- **Env example** [backend/.env.example](backend/.env.example): `ENABLE_PRISMA`, `OPENAI_API_KEY`, `OPENAI_MODEL`.
- **Brief modules** under `backend/src/modules/brief/`:
  - **session** — `Map` storage, `RequirementSession` + `clarificationLog` for stable Q→A context in LLM calls.
  - **input** — `POST /input/upload`: JSON `{ text }` and/or multipart `file` (`.txt` / `.docx` via mammoth), optional `text` field; normalization in [brief-input.service.ts](backend/src/modules/brief/input/brief-input.service.ts).
  - **llm** — [brief-llm.service.ts](backend/src/modules/brief/llm/brief-llm.service.ts): `parseRequirements`, `detectAmbiguities` (assigns question `id`s), `refineRequirements`, `generateJiraTickets`; strict JSON + `response_format: json_object`.
  - **workflow** — [brief-workflow.service.ts](backend/src/modules/brief/workflow/brief-workflow.service.ts) + [brief-workflow.controller.ts](backend/src/modules/brief/workflow/brief-workflow.controller.ts):
    - `GET /session/:id` — snapshot for the UI.
    - `POST /session/:id/process` — parse + ambiguity; `clarifying` vs `ready`.
    - `POST /session/:id/answer` — validate option vs `allowCustom`, append log, refine, re-detect.
    - `GET /session/:id/final` — **409** if not `ready`; generates Jira once, then **`done`** with cached tree on repeat.
    - `GET /session/:id/export-docx` — **409** until final exists; DOCX via [brief-docx.builder.ts](backend/src/modules/brief/workflow/brief-docx.builder.ts) (`docx` package).
- **Swagger** description tweak in [backend/src/main.ts](backend/src/main.ts).
- **Dependencies** in [backend/package.json](backend/package.json): `openai`, `multer`, `mammoth`, `docx`, `@types/multer`.

### Frontend (React)

- **[frontend/src/services/briefApi.ts](frontend/src/services/briefApi.ts)** — typed helpers including blob download for DOCX.
- **Pages**: [BriefInputPage.tsx](frontend/src/pages/brief/BriefInputPage.tsx), [BriefClarifyPage.tsx](frontend/src/pages/brief/BriefClarifyPage.tsx), [BriefReviewPage.tsx](frontend/src/pages/brief/BriefReviewPage.tsx), [BriefJiraPage.tsx](frontend/src/pages/brief/BriefJiraPage.tsx).
- **Routes** [frontend/src/routes/index.tsx](frontend/src/routes/index.tsx): `/brief`, `/brief/:sessionId/clarify|review|jira`.
- **Nav / home** — links to **Brief → Jira** and existing API test; layout width **max-w-4xl** for the tree.

### How to run

1. **Backend** — set `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`). For DB-free brief-only: `ENABLE_PRISMA=false`.
2. **Frontend** — `VITE_API_URL` if the API is not `http://localhost:3000`.

`npm run build` succeeds for both **backend** and **frontend**. A live check showed `POST /input/upload` with `Content-Type: application/json` works alongside `FileInterceptor('file')`.

All related todos are **completed**.

---

**User**

Modify the user input for selcting the options feature, first improve UX, the question that is answered should show a tick mark, also dont process after every questions answer, after all the questions have been answered then process again overall

---

**Cursor**

Implementing bulk submission on the backend and updating the clarification UI: per-question answered state with tick marks, improved option selection, and a single API call after all current questions are answered.



Adding `POST /session/:id/answers` to apply all current-round answers in one refine + ambiguity pass, and updating the clarification UI for local selection, ticks, and a single batch submit.



Reordering the private method before `submitAnswer` for clarity, then updating the frontend.



Moving the chat user message to after a successful API response so failed submissions don't show a false "submitted" message.



Here’s what changed.

### Backend
- **`POST /session/:id/answers`** — body `{ "answers": [ { "questionId", "answer" }, ... ] }` must cover **every** active question **exactly once**. Then the server runs **one** `refineRequirements` and **one** `detectAmbiguities` (same response shape as `/process`).
- Shared validation in **`validateAnswerForQuestion`**; **`POST /session/:id/answer`** still works for single-step use.

Files: [brief-workflow.controller.ts](backend/src/modules/brief/workflow/brief-workflow.controller.ts), [brief-workflow.service.ts](backend/src/modules/brief/workflow/brief-workflow.service.ts), [submit-answers.dto.ts](backend/src/modules/brief/workflow/dto/submit-answers.dto.ts).

### Frontend ([BriefClarifyPage.tsx](frontend/src/pages/brief/BriefClarifyPage.tsx))
- **Local only** until submit: choosing an option (or “Use custom answer”) updates `localAnswers` — **no API call** per question.
- **Tick + green ring** on each card when that question has a saved local answer; numbered dashed circle when not.
- **Option rows**: full-width, radio-style, **✓** in the circle on the selected row, indigo border/background when selected.
- **Progress**: “X of Y answered locally — submit once when all show a check.”
- **Sticky bar**: **“Submit all N answer(s)”** enabled only when all are answered; one call to **`submitAnswersBatch`** ([briefApi.ts](frontend/src/services/briefApi.ts)).
- After a **successful** round, the chat adds one user bubble listing all Q→A, then the assistant line for the next round or “all set.”

So: better selection UX, visible **✓** per answered question, and **one backend “process” per round** instead of after each answer.

---

**User**

it is keep asking questions again and again, in first step, 8 and then again 8 and then 5 and then 5 questions again, and most of them are same, 
I think there is some issue with confidence score

also give support for pdf for input and for output too

---

**Cursor**

Addressing repeated clarifying questions via stronger prompts, optional confidence-based suppression, and post-processing deduplication. Adding PDF upload support and PDF export alongside DOCX.



Implementing confidence-based clearing, deduplication against prior clarification questions, max-question cap, PDF text extraction for uploads, and PDF export.



Creating ambiguity post-processing, updating the LLM and workflow, adding PDF input/output, and updating the frontend.



Updating `brief-llm.service.ts` and workflow call sites.



Here’s what was wrong and what we changed.

### Repeated / duplicate clarifying questions

1. **`overall_confidence` (0–1)**  
   Ambiguity JSON is now `{ "overall_confidence": number, "questions": [...] }`.  
   If `overall_confidence >= AMBIGUITY_CONFIDENCE_CLEAR_THRESHOLD` (default **0.78**), that pass returns **no** new questions (treats the model as “good enough to proceed”).

2. **Prompt rules**  
   The model is told not to repeat topics already in **Prior clarifications (Q→A)** or in **Already-asked question titles**, and to return `questions: []` when there are no **new** gaps.

3. **Server-side cleanup** ([`brief-ambiguity-postprocess.ts`](backend/src/modules/brief/llm/brief-ambiguity-postprocess.ts))  
   - **Vs prior titles** from `clarificationLog` (fuzzy token overlap + prefix containment).  
   - **Within the same batch** (drops near-duplicate questions).  
   - **Hard cap** per round: `AMBIGUITY_MAX_QUESTIONS_PER_ROUND` (default **6**).

4. **Workflow** passes `priorQuestionTitles = clarificationLog.map(e => e.question)` into `detectAmbiguities` on every call ([`brief-workflow.service.ts`](backend/src/modules/brief/workflow/brief-workflow.service.ts)).

5. **Refine step**  
   Refine prompt now says to **remove** `missing_information` entries that the new Q&A actually resolves, so the next ambiguity pass isn’t fed the same “gaps” forever ([`brief-llm.service.ts`](backend/src/modules/brief/llm/brief-llm.service.ts)).

**Tuning** (in [`.env.example`](backend/.env.example) / your `.ENV`):

- **`AMBIGUITY_CONFIDENCE_CLEAR_THRESHOLD`** — lower (e.g. `0.70`) → more often “clear questions” from confidence alone; raise (e.g. `0.85`) → stricter before clearing.  
- **`AMBIGUITY_PRIOR_DEDUPE_SIMILARITY`** — higher (e.g. `0.72`) → stricter drop of questions similar to past ones.  
- **`AMBIGUITY_MAX_QUESTIONS_PER_ROUND`** — max questions after dedupe (model is also told this cap).

### PDF input

- [`brief-input.service.ts`](backend/src/modules/brief/input/brief-input.service.ts): `.pdf` / `application/pdf` via **`pdf-parse`** (text extraction). Empty / image-only PDFs → clear **400**.  
- Upload limit **15 MB**; copy updated to `.txt / .pdf / .docx` ([`brief-input.controller.ts`](backend/src/modules/brief/input/brief-input.controller.ts)).  
- Frontend: accept and copy updates on [`BriefInputPage.tsx`](frontend/src/pages/brief/BriefInputPage.tsx).

### PDF output

- [`brief-pdf.builder.ts`](backend/src/modules/brief/workflow/brief-pdf.builder.ts) using **`pdfkit`** (summary + Jira tree).  
- **`GET /session/:id/export-pdf`** ([`brief-workflow.controller.ts`](backend/src/modules/brief/workflow/brief-workflow.controller.ts)).  
- Jira page: **Export PDF** next to **Export DOCX** ([`BriefJiraPage.tsx`](frontend/src/pages/brief/BriefJiraPage.tsx)); [`downloadBriefPdf`](frontend/src/services/briefApi.ts) in `briefApi`.

### Config

[`configuration.ts`](backend/src/config/configuration.ts) exposes the three ambiguity env vars for `ConfigService`.

**Note:** Scanned PDFs with no text layer still cannot yield text; use OCR elsewhere or paste text. Backend and frontend builds both pass.

---

**User**

improve jira style breakdown UX, and export pdf is not working

---

**Cursor**

Investigating the PDF export failure and improving the Jira breakdown UI.



Fixing PDF generation: `import PDFDocument from 'pdfkit'` compiles to `pdfkit_1.default`, but pdfkit is CommonJS (`module.exports = PDFDocument`) — no `.default`. Replacing with `import PDFDocument = require('pdfkit')` and improving the Jira tree UI.



Updating `briefApi` export helpers for clearer errors and rewriting `BriefJiraPage` for improved tree UX.



Here’s what was going wrong and what we changed.

### PDF export not working
The server log showed: **`pdfkit_1.default is not a constructor`**.  
`pdfkit` is published as **CommonJS** (`module.exports = PDFDocument`), but TypeScript compiled `import PDFDocument from 'pdfkit'` to `new pdfkit_1.default()`, which is **`undefined`**.

**Fix:** use the TypeScript CJS import form in [`brief-pdf.builder.ts`](backend/src/modules/brief/workflow/brief-pdf.builder.ts):

```ts
import PDFDocument = require('pdfkit');
```

Also tightened PDF text layout: `contentWidth()` and `text({ indent, width })` so wrapping and margins behave. Removed `bufferPages: true` (not needed here). A quick run against the built output produces a valid PDF buffer.

### Frontend export behavior
In [`briefApi.ts`](frontend/src/services/briefApi.ts), DOCX and PDF downloads now share **`downloadBriefExport`**, which:

- Uses **`validateStatus: () => true`** so 4xx/5xx don’t get turned into an opaque axios error blob.
- Reads **JSON error bodies** from the blob when the export fails, so you see Nest’s `message` (e.g. 409 “call `/final` first”).
- Uses a **120s timeout** for large trees.
- **Appends the `<a>` to `document.body`**, clicks, then removes it (more reliable in some browsers).

### Jira breakdown UX ([`BriefJiraPage.tsx`](frontend/src/pages/brief/BriefJiraPage.tsx))
- **Color system:** violet = Epic, sky = Story, amber = Task, slate = Subtask (left accent + badge).
- **Cards:** each item is a rounded panel with a strong **left border** and hover state.
- **Chevron (▼/▶):** rows with children can **collapse/expand** that branch (default expanded).
- **Optional `key`** shown in a monospace chip.
- **Counts** under the subtitle (epics / stories / tasks / subtasks).
- **Legend** strip for the color meanings.
- **Loading** state with a small spinner.
- Export buttons show **“Preparing…”** while the blob request runs; export errors surface as readable text.

Restart or let `start:dev` recompile the backend so the PDF route picks up the `pdfkit` fix.

