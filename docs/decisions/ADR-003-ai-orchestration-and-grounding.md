# ADR-003: Provider-Agnostic AI Orchestration & Source Grounding

- **Status:** Accepted
- **Date:** 2026-12-16

## Decision
1. Isolate all LLM interactions behind `AiOrchestrationService` with a deterministic `mock` provider for local development and automated tests.
2. Treat external document contents and AI outputs as untrusted input: sanitize prompt-injection directives (`sanitizeUntrustedSourceText`) and validate outputs against strict Zod schemas (`GeneratedQuizOutputSchema`).
3. Enforce `validateSourceGrounding`: every generated question must include a `sourceEvidence.quote`, and any `pageStart`/`pageEnd` must fall within the requested range and actual `pageCount`.
