import 'dotenv/config';
import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { processDriveSyncJob, type DriveSyncJobData } from './processors/drive-sync.processor.js';
import {
  processPdfExtractionJob,
  type PdfExtractionJobData,
} from './processors/pdf-extraction.processor.js';

export const QUEUE_NAMES = {
  PDF_EXTRACTION: 'daynex-pdf-extraction',
  DRIVE_SYNC: 'daynex-drive-sync',
  QUIZ_GENERATION: 'daynex-quiz-generation',
  COURSE_DISCOVERY: 'daynex-course-discovery',
} as const;

export function createRedisConnection(): Redis {
  return new Redis({
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: null,
  });
}

async function main(): Promise<void> {
  const connection = createRedisConnection();
  connection.on('connect', () => {
    console.log('[daynex-worker] Connected to Redis');
  });
  connection.on('error', (err) => {
    console.error('[daynex-worker] Redis connection error:', err.message);
  });

  const pdfWorker = new Worker<PdfExtractionJobData>(
    QUEUE_NAMES.PDF_EXTRACTION,
    async (job) => processPdfExtractionJob(job.data),
    { connection: connection as never, concurrency: 2 },
  );

  const driveWorker = new Worker<DriveSyncJobData>(
    QUEUE_NAMES.DRIVE_SYNC,
    async (job) => processDriveSyncJob(job.data),
    { connection: connection as never, concurrency: 2 },
  );

  for (const w of [pdfWorker, driveWorker]) {
    w.on('completed', (job) => {
      console.log(`[daynex-worker] Job ${job.queueName}:${job.id} completed`);
    });
    w.on('failed', (job, err) => {
      console.error(`[daynex-worker] Job ${job?.queueName}:${job?.id} failed:`, err.message);
    });
  }

  const shutdown = async () => {
    console.log('[daynex-worker] Shutting down gracefully...');
    await Promise.all([pdfWorker.close(), driveWorker.close()]);
    await connection.quit();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (process.env.NODE_ENV !== 'test') {
  void main();
}
