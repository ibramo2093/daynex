# ADR-002: Least-Privilege Google Drive OAuth & Approval Gate

- **Status:** Accepted
- **Date:** 2026-12-16

## Decision
1. Request the read-only scope (`https://www.googleapis.com/auth/drive.readonly`) by default for initial file indexing.
2. Encrypt OAuth refresh tokens at rest using AES-256-GCM (`ENCRYPTION_KEY`) and never expose tokens to the frontend or audit logs.
3. Never rename, move, delete, or share Drive files automatically. All organization suggestions enter `OrganizationProposal` (`PENDING`) and require an explicit `Approval` record + `AuditEvent` before any write operation.
4. Never fake a live sync: when OAuth is not configured, `syncAuthorizedFiles` fails with `503 Service Unavailable` unless `useDevFixture: true` is explicitly invoked in non-production environments.
