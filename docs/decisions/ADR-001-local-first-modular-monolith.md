# ADR-001: Modular Monolith & Local-First Execution

- **Status:** Accepted
- **Date:** 2026-12-16

## Context
DAYNEX requires 14 integrated learning modules, background processing, and strict data integrity while keeping local setup and debugging straightforward.

## Decision
1. Implement the backend as a **NestJS modular monolith** under `/api/v1` with domain-separated modules (`AuthModule`, `UsersModule`, `WorkspaceModule`, `LearningPathsModule`, `PlannerModule`, `ResourcesModule`, `QuizModule`, `DriveModule`, `DiscoveryModule`, `AnalyticsModule`, `NotificationsModule`, `AuditModule`).
2. Run long-running tasks (PDF extraction, Drive sync, quiz generation, course discovery) in an independent **BullMQ worker** (`apps/worker`) backed by Redis.
3. Run PostgreSQL 16 and Redis 7 locally via Docker Compose (`infrastructure/docker-compose.yml`) and keep external integrations behind adapters with deterministic mock providers for local tests.

## Consequences
- Single API deployment and unified Prisma schema/migrations.
- Clean module boundaries allow extracting any domain or worker into a separate service if scale requires it later.
