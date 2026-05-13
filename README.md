# Hackathon full-stack template

Fast starter for hackathons: **NestJS + Prisma (PostgreSQL / MySQL)** backend and **Vite + React + Tailwind** frontend. Optional **MongoDB (Mongoose)** lives in a separate module for experiments—**Prisma remains the default** for relational data.

This repo also ships an **AI-powered Client Brief → Jira-style breakdown** flow: paste or upload requirements, answer clarifying questions in batches, review structured output, then export **DOCX** or **PDF**. Session data is **in-memory** (no DB required for that feature). See [Brief → Jira](#brief--jira-requirements-to-tickets) below.

## Quick setup

```bash
# From repository root
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

cd backend && npm install && npx prisma generate
cd ../frontend && npm install
```

**Brief-only (no Postgres):** set `ENABLE_PRISMA=false` and `OPENAI_API_KEY` in `backend/.env`. You can skip creating a database and `npm run prisma:migrate` below.

**PostgreSQL:** create the empty database **before** migrations or `start:dev` (otherwise Prisma shows **P1003** “Database does not exist”):

```bash
# Option A — CLI (same user as in DATABASE_URL, often your macOS user for local Postgres):
createdb hackathon

# Option B — psql (adjust -U if needed):
psql -U postgres -h localhost -c "CREATE DATABASE hackathon;"
```

Then from `backend/`: copy `backend/.env.example` → **`.env`** (lowercase; see note below), set `DATABASE_URL`, run migrations, start the API:

```bash
cd backend
cp .env.example .env   # skip if you already have .env or .ENV
npm run prisma:migrate
npm run start:dev
```

Use **`.env`** (recommended). If you only have **`.ENV`**, this template loads it when `.env` is missing.

Start both apps in two terminals:

```bash
# Terminal 1 — API
cd backend && npm run start:dev

# Terminal 2 — UI
cd frontend && npm run dev
```

| App      | URL                      |
| -------- | ------------------------ |
| Frontend | http://localhost:5173    |
| API      | http://localhost:3000    |
| Swagger  | http://localhost:3000/api/docs |
| Health   | http://localhost:3000/health   |
| Brief UI | http://localhost:5173/brief  |

---

## Brief → Jira: requirements to tickets

End-to-end flow: **input** → **parse + ambiguity (OpenAI)** → **clarification rounds** (batch submit) → **review** → **Jira tree** → **export DOCX/PDF**.

### Backend modules (`backend/src/modules/brief/`)

| Area | Role |
| ---- | ---- |
| `input` | `POST /input/upload` — JSON `{ "text" }` and/or multipart `file` (`.txt`, `.pdf`, `.docx`); normalizes text; creates session |
| `session` | In-memory `Map` of sessions (`RequirementSession`) |
| `llm` | OpenAI: parse, ambiguity + **confidence**, refine, Jira JSON; dedupe / caps for repeated questions |
| `workflow` | `POST /session/:id/process`, `POST /session/:id/answers`, `GET /session/:id/final`, exports |

### API (Brief)

| Method | Path | Description |
| ------ | ---- | ----------- |
| `POST` | `/input/upload` | Body JSON or multipart; returns `sessionId`, `normalizedText` |
| `GET` | `/session/:id` | Session snapshot (UI hydration) |
| `POST` | `/session/:id/process` | Parse + ambiguity detection |
| `POST` | `/session/:id/answer` | Single answer (legacy; UI uses batch) |
| `POST` | `/session/:id/answers` | **All** answers for the current question round; one refine + ambiguity pass |
| `GET` | `/session/:id/final` | Generate Jira tree when status is `ready` |
| `GET` | `/session/:id/export-docx` | Download DOCX (after `/final`) |
| `GET` | `/session/:id/export-pdf` | Download PDF (after `/final`) |

Swagger: **http://localhost:3000/api/docs** (tags **input**, **session**).

### Environment (Brief + optional DB skip)

Copy variables from `backend/.env.example`. Besides `OPENAI_API_KEY` / `OPENAI_MODEL`:

| Variable | Description |
| -------- | ----------- |
| `ENABLE_PRISMA` | Set to `false` to run **without** Postgres for local brief-only work (skips Prisma + sample `User` module). Default `true`. |
| `AMBIGUITY_CONFIDENCE_CLEAR_THRESHOLD` | `0`–`1`. If the model’s `overall_confidence` is **≥** this, no new questions are returned for that pass (default `0.78`). |
| `AMBIGUITY_MAX_QUESTIONS_PER_ROUND` | Max clarifying questions after dedupe (default `6`). |
| `AMBIGUITY_PRIOR_DEDUPE_SIMILARITY` | `0`–`1`; stricter = drop questions similar to already-asked titles (default `0.62`). |

### Frontend routes

| Path | Page |
| ---- | ---- |
| `/brief` | Paste / upload brief |
| `/brief/:sessionId/clarify` | Answer all questions in a round, then **Submit all** |
| `/brief/:sessionId/review` | Structured summary |
| `/brief/:sessionId/jira` | Collapsible Jira tree; **Export DOCX** / **Export PDF** |

API client helpers: `frontend/src/services/briefApi.ts` (blob exports parse JSON errors from failed responses).

### Notes

- **PDF upload** uses text extraction (`pdf-parse`); scanned/image-only PDFs may return empty text.  
- **PDF export** uses `pdfkit` (CommonJS import in `brief-pdf.builder.ts`).  
- Restarting the API **clears** in-memory sessions.

---

## Backend (`/backend`)

- **NestJS** + TypeScript  
- **dotenv** via `src/load-env.ts` (before `AppModule`) and `@nestjs/config`  
- **Global `ValidationPipe`** with `class-validator` / `class-transformer`  
- **Swagger** at **`/api/docs`**  
- **`GET /health`**  
- **Prisma** (optional when `ENABLE_PRISMA=false`): PostgreSQL or MySQL, sample `User` model, `PrismaModule` + `UserModule`  
- **Brief → Jira**: in-memory sessions + OpenAI (`src/modules/brief/`)  
- **Optional MongoDB**: `ENABLE_MONGODB=true` loads `MongooseConnectionModule` (see below)

### Run backend

```bash
cd backend
npm install
npx prisma generate
npm run start:dev
```

Production build:

```bash
npm run build
npm run start:prod
```

### Environment (`backend/.env`)

Copy from `backend/.env.example`. Important variables:

| Variable          | Description |
| ----------------- | ----------- |
| `PORT`            | HTTP port (default `3000`) |
| `ENABLE_PRISMA`   | `false` to skip Prisma + `UserModule` (brief-only local dev; no `DATABASE_URL` needed) |
| `DATABASE_URL`    | Prisma connection string when Prisma is enabled |
| `CORS_ORIGIN`     | Comma-separated allowed origins (default `http://localhost:5173`) |
| `OPENAI_API_KEY`  | Required for Brief → Jira LLM calls |
| `OPENAI_MODEL`    | e.g. `gpt-4.1-mini` (see `.env.example`) |
| `ENABLE_MONGODB`  | `true` to connect Mongoose (optional) |
| `MONGODB_URI`     | Mongo connection string when Mongo is enabled |

Ambiguity tuning variables are listed in the [Brief → Jira](#brief--jira-requirements-to-tickets) section.

---

## Database: Prisma (default)

Schema: `backend/prisma/schema.prisma`. Example model: `User` (`id`, `name`, `email`, `createdAt`).

### Switch between PostgreSQL and MySQL

1. Edit **`backend/prisma/schema.prisma`** → `datasource db` → set **`provider`** to **`postgresql`** or **`mysql`**.  
2. Set **`DATABASE_URL`** in `backend/.env` to match the provider.

Examples:

```env
# PostgreSQL
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/hackathon?schema=public"

# MySQL
DATABASE_URL="mysql://USER:PASSWORD@localhost:3306/hackathon"
```

3. If you change provider on an existing dev database, prefer a fresh DB or run `prisma migrate reset` after backing up data.  
4. Regenerate client and run migrations:

```bash
cd backend
npx prisma generate
npm run prisma:migrate
```

### Prisma scripts (from `backend/`)

| Script | Purpose |
| ------ | ------- |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run prisma:migrate` | Create/apply dev migrations (`migrate dev`) |
| `npm run prisma:migrate:deploy` | Apply migrations in CI/prod (`migrate deploy`) |
| `npm run prisma:push` | Push schema without migration files (prototyping only) |
| `npm run prisma:studio` | Open Prisma Studio |

Initial migration in this template targets **PostgreSQL**. For **MySQL**, after switching `provider` to `mysql`, run `npx prisma migrate dev --name init_mysql` (or reset) so migration history matches your engine.

---

## Optional MongoDB (Mongoose)

**Separated from Prisma** under `backend/src/database/mongoose/`:

- `mongoose-connection.module.ts` — registers `MongooseModule.forRootAsync`  
- `schemas/user.schema.ts` — sample `UserMongo` document schema (`users_mongo` collection)

Enable:

```env
ENABLE_MONGODB=true
MONGODB_URI=mongodb://127.0.0.1:27017/hackathon
```

REST **`/users`** in this template uses **Prisma only**. Use the Mongoose schema when you add Mongo-specific modules or routes.

---

## Swagger

With the API running, open **http://localhost:3000/api/docs**. Try **`GET /health`**, **`POST /users`** when Prisma is enabled (JSON body: `{ "name": "...", "email": "..." }`), and the **input** / **session** Brief routes when `OPENAI_API_KEY` is set.

---

## Frontend (`/frontend`)

- Vite + React + TypeScript  
- Tailwind CSS v4 (`@tailwindcss/vite` + `@import "tailwindcss"` in `src/index.css`)  
- React Router (`src/routes/`)  
- Central Axios client: `src/services/api.ts`  
- TanStack Query: `src/main.tsx` + example `src/hooks/useHealth.ts`  
- Pages: **Home**, **API test** (`GET /health`), **Brief → Jira** (`/brief` …)

### Run frontend

```bash
cd frontend
npm install
npm run dev
```

### Environment (`frontend/.env`)

Copy from `frontend/.env.example`:

```env
VITE_API_URL=http://localhost:3000
```

---

## Project layout

```
/backend
  /prisma
    schema.prisma
    /migrations
  /src
    /common/health
    /config
    /database
      /prisma
      /mongoose
    /modules
      /brief
        /input
        /session
        /llm
        /workflow
      /user
    main.ts
    app.module.ts

/frontend
  /src
    /components
    /config
    /hooks
    /layouts
    /pages
      /brief
    /routes
    /services
      briefApi.ts
```

---

## PostgreSQL / MySQL / MongoDB (local, no Docker)

**PostgreSQL:** create database `hackathon` (`createdb hackathon` or `CREATE DATABASE hackathon;`), set `DATABASE_URL`, then run `npm run prisma:migrate` from `backend/`. If you see **P1003**, the database name in your URL does not exist yet—create it or change the URL to an existing database (e.g. `postgres` only for quick local tests).

**MySQL:** create database `hackathon`, set `provider = "mysql"` and `DATABASE_URL`, then migrate as above.

**MongoDB (optional):** run `mongod`, set `ENABLE_MONGODB=true` and `MONGODB_URI`. No Prisma step required for Mongo.

---

## License

Use freely for hackathons and internal starters.
