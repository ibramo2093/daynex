# DAYNEX REST API v1 Overview

- **Base URL:** `http://localhost:3001/api/v1`
- **Interactive Swagger UI:** `http://localhost:3001/api/docs`
- **Response Envelope:** All endpoints return `{ success: true, data, meta: { correlationId, timestamp } }` or `{ success: false, error: { code, message, details? }, meta }`.
- **Auth & CSRF:** Supports `Authorization: Bearer <token>` or `HttpOnly` `daynex_session` cookie + `X-CSRF-Token` header on mutating requests.

## Route Groups
- `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/csrf`
- `GET /me`, `PATCH /me/preferences`
- `GET /workspaces`, `GET /workspaces/:id`, `POST /workspaces`, `PATCH /workspaces/:id`, `DELETE /workspaces/:id`
- `GET /learning-paths`, `GET /learning-paths/:id`, `POST /learning-paths`, `POST /learning-paths/:id/stages`, `POST /learning-paths/stages/:stageId/topics`, `PATCH /learning-paths/topics/:topicId`
- `GET /plans/today`, `POST /plans/generate`, `POST /plans/:id/confirm`, `DELETE /plans/:id/items/:itemId`, `POST /plans/reschedule-missed`
- `GET /study-tasks`, `POST /study-tasks`, `POST /study-sessions`, `PATCH /study-sessions/:id/complete`
- `GET /resources`, `POST /resources`, `POST /resources/pdf/upload`, `POST /resources/:id/study-plan`, `PATCH /resources/:id/video-progress`
- `GET /quizzes`, `GET /quizzes/weak-topics`, `GET /quizzes/:id`, `POST /quizzes/generate`, `POST /quizzes/:id/attempts`
- `GET /drive/status`, `POST /integrations/google-drive/connect`, `POST /integrations/google-drive/sync`, `POST /integrations/google-drive/disconnect`, `GET /drive/files`, `GET /drive/proposals`, `POST /drive/proposals/:id/approve`, `POST /drive/proposals/:id/reject`
- `GET /discovery/recommendations`, `POST /discovery/refresh`, `POST /discovery/submit-url`, `POST /discovery/recommendations/:id/decision`
- `GET /analytics/overview`, `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`, `GET /health`
