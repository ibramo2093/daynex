# DAYNEX — Personal Learning Operating System

> *"You don't organize your learning. Your system organizes it for you."*

DAYNEX is a local-first **Personal Learning Operating System** managing two parallel learning domains—**Programming Learning** and **Institute Academic Study**—through a restrained **Dark Shadow Shell** interface.

## Stack
- **Frontend:** React 19, TypeScript, Vite, React Router, TanStack Query (`apps/web`)
- **Backend:** NestJS 11, TypeScript, REST API (`/api/v1`), Swagger (`/api/docs`), Argon2id + Cookie/JWT + CSRF (`apps/api`)
- **Database:** PostgreSQL 16 + Prisma ORM (`apps/api/prisma/schema.prisma`)
- **Background Jobs:** Redis 7 + BullMQ (`apps/worker`)
- **Shared Packages:** `@daynex/contracts` (enums, envelopes, Zod schemas), `@daynex/ui` (Dark Shadow Shell tokens & primitives), `@daynex/config`

## Implemented Modules (All 14)
1. Command Center (`/`)
2. Programming Workspace (`/programming`)
3. Institute Workspace (`/institute`)
4. Daily Planner (`/planner`)
5. Learning Paths (`/paths`)
6. Google Drive Manager (`/drive`)
7. PDF Study Manager (`/pdf-study`)
8. Video Resource Manager (`/videos`)
9. AI Study Lab (`/ai-lab`)
10. Quiz Generator (`/quizzes`)
11. Course Discovery (`/discovery`)
12. Progress Analytics (`/analytics`)
13. Notifications (`/notifications`)
14. Settings & Integrations (`/settings`)

## Local Setup

```bash
# 1. Copy environment variables
cp .env.example .env

# 2. Install workspace dependencies
pnpm install

# 3. Start PostgreSQL 16 and Redis 7 locally
pnpm infra:up

# 4. Generate Prisma client & apply migrations
pnpm db:generate
pnpm db:migrate

# 5. Start API, Worker, and Web in development
pnpm dev
```

- **Web App:** `http://localhost:5173`
- **API v1:** `http://localhost:3001/api/v1`
- **Swagger Docs:** `http://localhost:3001/api/docs`

## Build & Test Commands

```bash
pnpm build      # Build all packages and apps
pnpm typecheck  # Strict TypeScript check across workspace
pnpm test       # Run all unit, security, and UI tests
```
