# Environment Variable Reference

All variables are defined in `.env.example`. Never commit `.env` or real credentials.

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | Runtime environment (`development` \| `production` \| `test`) |
| `APP_PORT` | `3001` | NestJS API HTTP port |
| `WEB_PORT` | `5173` | Vite frontend dev server port |
| `WEB_ORIGIN` | `http://localhost:5173` | Allowed CORS origin (with credentials) |
| `DATABASE_URL` | `postgresql://daynex:daynex_local_dev@localhost:5432/daynex?schema=public` | PostgreSQL connection string for Prisma |
| `REDIS_HOST` | `localhost` | Redis host for BullMQ |
| `REDIS_PORT` | `6379` | Redis port |
| `REDIS_PASSWORD` | *(empty)* | Optional Redis password |
| `JWT_SECRET` | `replace-with-32-plus-char-random-jwt-secret` | JWT signing secret |
| `JWT_EXPIRES_IN` | `7d` | Session token expiration |
| `COOKIE_SECRET` | `replace-with-32-plus-char-random-cookie-secret` | Cookie parser secret |
| `CSRF_SECRET` | `replace-with-32-plus-char-random-csrf-secret` | CSRF protection secret |
| `ENCRYPTION_KEY` | `0123...` (64 hex chars) | 32-byte AES-256-GCM key for encrypting OAuth refresh tokens |
| `UPLOAD_DIR` | `./uploads` | Local directory for uploaded PDFs |
| `MAX_UPLOAD_BYTES` | `26214400` | Max PDF upload size (25 MB) |
| `AI_PROVIDER` | `mock` | AI adapter (`mock` \| `openai` \| `gemini` \| `anthropic`) |
| `AI_MODEL` | `mock-daynex-v1` | Model identifier recorded on generated quizzes |
| `AI_API_KEY` | *(empty)* | External AI provider key (optional; `mock` used if empty) |
| `AI_TIMEOUT_MS` | `20000` | AI request timeout in milliseconds |
| `AI_MAX_RETRIES` | `2` | Max retry attempts on transient AI failures |
| `GOOGLE_CLIENT_ID` | *(empty)* | Google OAuth Client ID (optional) |
| `GOOGLE_CLIENT_SECRET` | *(empty)* | Google OAuth Client Secret (optional) |
| `GOOGLE_REDIRECT_URI` | `http://localhost:3001/api/v1/integrations/google-drive/callback` | Google OAuth callback URL |
| `GOOGLE_DRIVE_SCOPES` | `https://www.googleapis.com/auth/drive.readonly` | Least-privilege Drive scope |
| `DISCOVERY_ALLOW_LIVE_FETCH` | `false` | Controls live external catalog fetching |
