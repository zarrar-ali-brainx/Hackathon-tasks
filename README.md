# Hackathon full-stack template

Fast starter for hackathons: **NestJS + Prisma (PostgreSQL / MySQL)** backend and **Vite + React + Tailwind** frontend. Optional **MongoDB (Mongoose)** lives in a separate module for experiments—**Prisma remains the default** for relational data.

## Quick setup

```bash
# From repository root
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

cd backend && npm install && npx prisma generate
cd ../frontend && npm install
```

**No database yet?** Leave **`ENABLE_DATABASE=false`** (default in `.env.example`) and run `npm run start:dev` — **`/health`** and the frontend API test page work without Postgres.

**When you want SQL:** set **`ENABLE_DATABASE=true`**, create the empty database **before** migrations or `start:dev` (otherwise Prisma shows **P1003** “Database does not exist”):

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

---

## Backend (`/backend`)

- **NestJS** + TypeScript  
- **dotenv** via `src/load-env.ts` (before `AppModule`) and `@nestjs/config`  
- **Global `ValidationPipe`** with `class-validator` / `class-transformer`  
- **Swagger** at **`/api/docs`**  
- **`GET /health`**  
- **Prisma** (default): PostgreSQL or MySQL, sample `User` model, `PrismaModule` + `UserModule`  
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
| `ENABLE_DATABASE` | `true` to load Prisma + `/users` (default `false` for quick start) |
| `DATABASE_URL`    | Prisma connection string when `ENABLE_DATABASE=true` |
| `CORS_ORIGIN`     | Comma-separated allowed origins (default `http://localhost:5173`) |
| `ENABLE_MONGODB`  | `true` to connect Mongoose (optional) |
| `MONGODB_URI`     | Mongo connection string when Mongo is enabled |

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

With the API running, open **http://localhost:3000/api/docs**. Try **`GET /health`** and **`POST /users`** (JSON body: `{ "name": "...", "email": "..." }`).

---

## Frontend (`/frontend`)

- Vite + React + TypeScript  
- Tailwind CSS v4 (`@tailwindcss/vite` + `@import "tailwindcss"` in `src/index.css`)  
- React Router (`src/routes/`)  
- Central Axios client: `src/services/api.ts`  
- TanStack Query: `src/main.tsx` + example `src/hooks/useHealth.ts`  
- Pages: **Home**, **API test** (`GET /health`)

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
    /modules/user
    main.ts
    app.module.ts

/frontend
  /src
    /components
    /config
    /hooks
    /layouts
    /pages
    /routes
    /services
```

---

## PostgreSQL / MySQL / MongoDB (local, no Docker)

**PostgreSQL:** create database `hackathon` (`createdb hackathon` or `CREATE DATABASE hackathon;`), set `DATABASE_URL`, then run `npm run prisma:migrate` from `backend/`. If you see **P1003**, the database name in your URL does not exist yet—create it or change the URL to an existing database (e.g. `postgres` only for quick local tests).

**MySQL:** create database `hackathon`, set `provider = "mysql"` and `DATABASE_URL`, then migrate as above.

**MongoDB (optional):** run `mongod`, set `ENABLE_MONGODB=true` and `MONGODB_URI`. No Prisma step required for Mongo.

---

## License

Use freely for hackathons and internal starters.
