import { describe, expect, it } from 'vitest';
import { QUEUE_NAMES } from '../src/main.js';

describe('worker queue configuration', () => {
  it('defines deterministic BullMQ queue names', () => {
    expect(QUEUE_NAMES.PDF_EXTRACTION).toBe('daynex-pdf-extraction');
    expect(QUEUE_NAMES.DRIVE_SYNC).toBe('daynex-drive-sync');
    expect(QUEUE_NAMES.QUIZ_GENERATION).toBe('daynex-quiz-generation');
    expect(QUEUE_NAMES.COURSE_DISCOVERY).toBe('daynex-course-discovery');
  });
});
