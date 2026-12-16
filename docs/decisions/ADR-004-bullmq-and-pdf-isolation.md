# ADR-004: BullMQ Queue Semantics & Safe PDF Processing

- **Status:** Accepted
- **Date:** 2026-12-16

## Decision
1. Run PDF extraction and Drive sync jobs in `apps/worker` using BullMQ + Redis with explicit state transitions (`QUEUED -> EXTRACTING -> EXTRACTED / OCR_REQUIRED / FAILED`).
2. Validate PDF uploads using MIME type, 25 MB size limit, and `%PDF-` magic bytes before parsing.
3. Mark low-text-density PDFs as `OCR_REQUIRED` rather than fabricating extracted text or quiz questions.
