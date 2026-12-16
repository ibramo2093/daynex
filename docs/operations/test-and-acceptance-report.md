# DAYNEX Test Coverage & Acceptance Report

## 1. Automated Test Suite Summary
All tests are executed with `pnpm test` (Vitest + Testing Library + Supertest + NestJS Testing).

| Package | Test File | Scope |
|---|---|---|
| `@daynex/api` | `test/crypto.util.spec.ts` | AES-256-GCM OAuth token encryption, tampered ciphertext rejection, key length validation |
| `@daynex/api` | `test/auth.service.spec.ts` | Argon2id password hashing, duplicate email conflict, invalid login rejection, audit event |
| `@daynex/api` | `test/workspace.service.spec.ts` | Programming & Institute workspace creation, IDOR `ForbiddenException` enforcement, soft-delete check |
| `@daynex/api` | `test/scheduler.engine.spec.ts` | Zero overlapping sessions, commitment exclusion, prerequisite enforcement, invalid PDF page-range rejection |
| `@daynex/api` | `test/resources.service.spec.ts` | Daily page-range splitting (`1-15`, `16-30`, `31-45`), out-of-bounds rejection, PDF `%PDF-` magic bytes check, Video URL requirement |
| `@daynex/api` | `test/ai-grounding.spec.ts` | Prompt-injection sanitization, fabricated page reference rejection, Zod schema validation, mock grounded quiz generation |
| `@daynex/api` | `test/drive.service.spec.ts` | Refusal to fake live sync without OAuth, encrypted token non-leakage, file classification, explicit `Approval` + `AuditEvent` gate |
| `@daynex/api` | `test/discovery.service.spec.ts` | Course deduplication, unverified marking for user-supplied URLs, no auto-enrollment, ownership & approval gate |
| `@daynex/api` | `test/security-http.spec.ts` | Unauthenticated 401 envelope, DTO unknown-field rejection, CSRF enforcement on cookie mutations, Swagger OpenAPI generation |
| `@daynex/worker` | `test/queue-names.spec.ts` | Deterministic BullMQ queue configuration |
| `@daynex/web` | `test/app.spec.tsx` | Application boot & loading state |
| `@daynex/web` | `test/shell.spec.tsx` | All 14 Dark Shadow Shell launcher routes, icon-rail collapse, module search filtering |

## 2. Acceptance Criteria Verification
- Separate `PROGRAMMING` and `INSTITUTE` workspaces: **Implemented & unit-tested**.
- Dark Shadow Shell (`#0A0A0B`, `#181717`, `#D4AF37`) + 14-module launcher: **Implemented & UI-tested**.
- Deterministic conflict-free Daily Planner: **Implemented & unit-tested**.
- PDF page-range validation & Video canonical URLs: **Implemented & unit-tested**.
- Source-grounded AI Quiz generation & weak-topic revision proposals: **Implemented & unit-tested**.
- Google Drive read-only indexing & explicit approval gate: **Implemented & unit-tested (mocked/fixture)**.
- Course Discovery with `PENDING → APPROVED / REJECTED / SAVED`: **Implemented & unit-tested**.
- Ownership checks, Argon2id, CSRF, DTO validation, Swagger: **Implemented & HTTP-tested**.

## 3. Known Limitations (Verified Scope)
1. **Docker / Live PostgreSQL & Redis Execution:** In this environment, `/var/run/docker.sock` returned `permission denied` (the host user's `docker` group requires a fresh login/session or `newgrp docker`). Therefore, `prisma migrate dev` and live PostgreSQL/Redis integration tests against a running container were not executed in this session.
2. **External Integrations (Google Drive OAuth & Live LLM Providers):** Tested with deterministic local mocks/adapters (`MockAiProvider`, `drive.service.spec.ts`, explicit dev fixture mode). Live Google Drive API calls and live external LLM calls require valid `.env` credentials (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AI_API_KEY`) and are classified as unverified against live external endpoints.
3. **Browser Screenshots:** Not captured in this session because the API/Web servers were not booted against a live PostgreSQL instance.
