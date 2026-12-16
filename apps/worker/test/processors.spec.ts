import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { describe, expect, it } from 'vitest';
import { PdfExtractionStatus } from '@daynex/contracts';
import { processDriveSyncJob } from '../src/processors/drive-sync.processor.js';
import { processPdfExtractionJob } from '../src/processors/pdf-extraction.processor.js';

describe('worker processors', () => {
  it('rejects files without %PDF- magic bytes', async () => {
    const tmpFile = path.join(os.tmpdir(), `daynex-test-${Date.now()}.pdf`);
    await fs.writeFile(tmpFile, 'NOT_A_PDF_HEADER');
    try {
      const res = await processPdfExtractionJob({
        resourceId: 'res-1',
        filePath: tmpFile,
      });
      expect(res.status).toBe(PdfExtractionStatus.FAILED);
      expect(res.note).toMatch(/Invalid PDF signature/i);
    } finally {
      await fs.unlink(tmpFile).catch(() => undefined);
    }
  });

  it('never fakes live Drive sync in worker without fixture flag', async () => {
    const res = await processDriveSyncJob({
      connectionId: 'conn-1',
      userId: 'user-1',
      useFixture: false,
    });
    expect(res.status).toBe('FAILED');
    expect(res.error).toMatch(/not configured/i);
  });
});
