# DAYNEX Operator Guide

## Local Operations
- **Start Postgres & Redis:** `pnpm infra:up`
- **Stop Postgres & Redis:** `pnpm infra:down`
- **Apply Migrations:** `pnpm db:migrate` (dev) or `pnpm db:deploy` (CI/prod-like)
- **Run All Services:** `pnpm dev`

## PostgreSQL Backup & Restore (Local)
```bash
# Backup
docker exec daynex-postgres pg_dump -U daynex -d daynex > daynex_backup.sql

# Restore
cat daynex_backup.sql | docker exec -i daynex-postgres psql -U daynex -d daynex
```

## Security & Incident Checks
- Audit trail is stored in the `AuditEvent` table with sensitive keys (`password`, `token`, `secret`, `cookie`) redacted.
- Rotate `JWT_SECRET` or `ENCRYPTION_KEY` by updating `.env` and restarting `apps/api` (note: rotating `ENCRYPTION_KEY` requires re-connecting Drive OAuth tokens).
