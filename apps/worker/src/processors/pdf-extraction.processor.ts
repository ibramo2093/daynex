import { PdfExtractionStatus } from '@daynex/contracts';
import * as fs from 'fs/promises';
import pdfParse from 'pdf-parse';

export interface PdfExtractionJobData {
  resourceId: string;
  filePath: string;
  maxBytes?: number;
}

export interface PdfExtractionResult {
  resourceId: string;
  status: PdfExtractionStatus;
  pageCount: number | null;
  extractedText: string;
  note?: string;
}

export async function processPdfExtractionJob(
  data: PdfExtractionJobData,
): Promise<PdfExtractionResult> {
  const maxBytes = data.maxBytes ?? 25 * 1024 * 1024;
  const stat = await fs.stat(data.filePath);
  if (stat.size > maxBytes) {
    return {
      resourceId: data.resourceId,
      status: PdfExtractionStatus.FAILED,
      pageCount: null,
      extractedText: '',
      note: `File exceeds maximum size limit (${maxBytes} bytes)`,
    };
  }

  const buffer = await fs.readFile(data.filePath);
  if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return {
      resourceId: data.resourceId,
      status: PdfExtractionStatus.FAILED,
      pageCount: null,
      extractedText: '',
      note: 'Invalid PDF signature',
    };
  }

  try {
    const parsed = await pdfParse(buffer);
    const text = (parsed.text ?? '').trim();
    const pageCount = parsed.numpages || 1;

    if (text.length < 30) {
      return {
        resourceId: data.resourceId,
        status: PdfExtractionStatus.OCR_REQUIRED,
        pageCount,
        extractedText: text,
        note: 'Low readable text density; OCR or manual review required.',
      };
    }

    return {
      resourceId: data.resourceId,
      status: PdfExtractionStatus.EXTRACTED,
      pageCount,
      extractedText: text.slice(0, 200_000),
    };
  } catch (err) {
    return {
      resourceId: data.resourceId,
      status: PdfExtractionStatus.FAILED,
      pageCount: null,
      extractedText: '',
      note: err instanceof Error ? err.message : 'PDF parsing failed',
    };
  }
}
