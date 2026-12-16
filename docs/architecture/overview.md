# DAYNEX System Architecture (v1.0)

## Overview
DAYNEX is a local-first **Personal Learning Operating System** built as a modular monolith with clear domain boundaries and background job workers.

## Monorepo Layout
- `apps/web` — React + TypeScript + Vite + React Router + TanStack Query (Dark Shadow Shell)
- `apps/api` — NestJS REST API (`/api/v1`), Prisma ORM, Swagger (`/api/docs`), Argon2id auth, CSRF & rate limiting
- `apps/worker` — BullMQ processors for Drive sync, PDF extraction, quiz generation, and course discovery
- `packages/contracts` — Shared TypeScript enums, API response envelopes, and Zod schemas
- `packages/ui` — Dark Shadow Shell design tokens (`#0A0A0B`, `#181717`, `#D4AF37`) and accessible primitives
- `infrastructure/docker-compose.yml` — Local PostgreSQL 16 and Redis 7

## Security Boundaries
- Passwords hashed with Argon2id.
- Browser sessions use `HttpOnly`, `SameSite=Lax` cookies paired with double-submit `X-CSRF-Token` validation on mutating requests.
- OAuth refresh tokens are encrypted at rest with AES-256-GCM (`ENCRYPTION_KEY`) and never returned to the client.
- Every user-owned query is scoped by `userId` to prevent IDOR.
- Audit events redact sensitive keys (`password`, `token`, `secret`, `cookie`) before persistence.
