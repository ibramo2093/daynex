import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PdfExtractionStatus, Prisma, ResourceType } from '@prisma/client';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import pdfParse from 'pdf-parse';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateResourceDto,
  GeneratePdfStudyTasksDto,
  UpdateVideoProgressDto,
} from './dto/resources.dto';

const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB

export function splitPagesIntoRanges(
  totalPages: number,
  pagesPerDay: number,
): Array<{ startPage: number; endPage: number; dayIndex: number }> {
  if (totalPages < 1) {
    throw new BadRequestException('Document must have at least 1 page');
  }
  if (pagesPerDay < 1) {
    throw new BadRequestException('pagesPerDay must be at least 1');
  }
  const ranges: Array<{ startPage: number; endPage: number; dayIndex: number }> = [];
  let start = 1;
  let day = 1;
  while (start <= totalPages) {
    const end = Math.min(start + pagesPerDay - 1, totalPages);
    ranges.push({ startPage: start, endPage: end, dayIndex: day });
    start = end + 1;
    day++;
  }
  return ranges;
}

@Injectable()
export class ResourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listForUser(userId: string, type?: ResourceType, workspaceId?: string) {
    return this.prisma.resource.findMany({
      where: {
        deletedAt: null,
        workspace: { userId, deletedAt: null },
        ...(type ? { type } : {}),
        ...(workspaceId ? { workspaceId } : {}),
      },
      include: {
        workspace: { select: { id: true, name: true, type: true } },
        _count: { select: { studyTasks: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOwned(userId: string, resourceId: string) {
    const resource = await this.prisma.resource.findUnique({
      where: { id: resourceId },
      include: { workspace: true },
    });
    if (!resource || resource.deletedAt || resource.workspace.deletedAt) {
      throw new NotFoundException('Resource not found');
    }
    if (resource.workspace.userId !== userId) {
      throw new ForbiddenException('You do not own this resource');
    }
    return resource;
  }

  async createResource(userId: string, dto: CreateResourceDto) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: dto.workspaceId },
    });
    if (!workspace || workspace.deletedAt) {
      throw new NotFoundException('Workspace not found');
    }
    if (workspace.userId !== userId) {
      throw new ForbiddenException('You do not own this workspace');
    }

    if (dto.type === ResourceType.VIDEO && !dto.canonicalUrl) {
      throw new BadRequestException('Video resources require a canonicalUrl');
    }

    const extractionStatus =
      dto.type === ResourceType.PDF
        ? dto.extractedText && dto.extractedText.trim().length > 20
          ? PdfExtractionStatus.EXTRACTED
          : PdfExtractionStatus.OCR_REQUIRED
        : null;

    const resource = await this.prisma.resource.create({
      data: {
        workspaceId: dto.workspaceId,
        type: dto.type,
        title: dto.title.trim(),
        canonicalUrl: dto.canonicalUrl?.trim() ?? null,
        pageCount: dto.pageCount ?? null,
        extractedText: dto.extractedText ?? null,
        extractionStatus,
        metadata: (dto.metadata ?? {}) as Prisma.InputJsonValue,
      },
      include: {
        workspace: { select: { id: true, name: true, type: true } },
      },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'RESOURCE_CREATED',
      targetType: 'Resource',
      targetId: resource.id,
      metadata: { type: resource.type, title: resource.title },
    });

    return resource;
  }

  async uploadPdf(
    userId: string,
    workspaceId: string,
    file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
    title?: string,
  ) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
    });
    if (!workspace || workspace.deletedAt) {
      throw new NotFoundException('Workspace not found');
    }
    if (workspace.userId !== userId) {
      throw new ForbiddenException('You do not own this workspace');
    }

    if (file.mimetype !== 'application/pdf') {
      throw new BadRequestException('Only application/pdf uploads are permitted');
    }
    if (file.size > MAX_PDF_BYTES) {
      throw new BadRequestException('PDF exceeds maximum allowed size of 25 MB');
    }
    // Check PDF magic bytes (%PDF-)
    if (file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new BadRequestException('File signature is not a valid PDF document');
    }

    const uploadDir = path.resolve(
      process.env.UPLOAD_DIR ?? (process.env.VERCEL ? '/tmp/daynex-uploads' : './uploads'),
    );
    await fs.mkdir(uploadDir, { recursive: true });
    const safeFilename = `${randomUUID()}.pdf`;
    const fullPath = path.join(uploadDir, safeFilename);
    await fs.writeFile(fullPath, file.buffer);

    let pageCount: number | null = null;
    let extractedText = '';
    let extractionStatus: PdfExtractionStatus = PdfExtractionStatus.EXTRACTED;
    let extractionNote: string | null = null;

    try {
      const parsed = await pdfParse(file.buffer);
      pageCount = parsed.numpages || 1;
      extractedText = (parsed.text ?? '').trim();
      if (extractedText.length < 30) {
        extractionStatus = PdfExtractionStatus.OCR_REQUIRED;
        extractionNote = 'Low readable text density; OCR or manual review required before quiz generation.';
      }
    } catch {
      extractionStatus = PdfExtractionStatus.FAILED;
      extractionNote = 'PDF parser failed to extract text safely.';
    }

    const resource = await this.prisma.resource.create({
      data: {
        workspaceId,
        type: ResourceType.PDF,
        title: title?.trim() || path.basename(file.originalname, '.pdf'),
        storagePath: safeFilename,
        mimeType: 'application/pdf',
        fileSizeBytes: file.size,
        pageCount,
        extractedText: extractedText.slice(0, 200_000),
        extractionStatus,
        extractionNote,
      },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'PDF_UPLOADED',
      targetType: 'Resource',
      targetId: resource.id,
      metadata: { pageCount, extractionStatus, fileSizeBytes: file.size },
    });

    return resource;
  }

  async generatePdfStudyTasks(
    userId: string,
    resourceId: string,
    dto: GeneratePdfStudyTasksDto,
  ) {
    const resource = await this.getOwned(userId, resourceId);
    if (resource.type !== ResourceType.PDF) {
      throw new BadRequestException('Study range generation is only supported for PDF resources');
    }
    if (!resource.pageCount || resource.pageCount < 1) {
      throw new BadRequestException('PDF pageCount is unknown; set or extract pageCount first');
    }

    const ranges = splitPagesIntoRanges(resource.pageCount, dto.pagesPerDay);
    const now = Date.now();
    const created = [];

    for (const r of ranges) {
      const dueAt = new Date(now + (r.dayIndex - 1) * 24 * 60 * 60 * 1000);
      const task = await this.prisma.studyTask.create({
        data: {
          userId,
          resourceId: resource.id,
          topicId: dto.topicId ?? null,
          title: `Day ${r.dayIndex}: ${resource.title} (pp. ${r.startPage}–${r.endPage})`,
          startPage: r.startPage,
          endPage: r.endPage,
          dueAt,
          estimatedMinutes: dto.minutesPerTask ?? 45,
          priority: 3,
        },
      });
      created.push(task);
    }

    return created;
  }

  async updateVideoProgress(
    userId: string,
    resourceId: string,
    dto: UpdateVideoProgressDto,
  ) {
    const resource = await this.getOwned(userId, resourceId);
    if (resource.type !== ResourceType.VIDEO) {
      throw new BadRequestException('Video progress is only supported for VIDEO resources');
    }

    const currentMeta = (resource.metadata as Record<string, unknown>) ?? {};
    const existingNotes = Array.isArray(currentMeta.notes)
      ? (currentMeta.notes as Array<Record<string, unknown>>)
      : [];

    const updatedNotes = dto.timestampNote
      ? [
          ...existingNotes,
          {
            note: dto.timestampNote.trim(),
            watchedSeconds: dto.watchedSeconds ?? 0,
            createdAt: new Date().toISOString(),
          },
        ]
      : existingNotes;

    return this.prisma.resource.update({
      where: { id: resourceId },
      data: {
        metadata: {
          ...currentMeta,
          ...(dto.watchedSeconds !== undefined ? { watchedSeconds: dto.watchedSeconds } : {}),
          ...(dto.completed !== undefined ? { completed: dto.completed } : {}),
          notes: updatedNotes,
        } as Prisma.InputJsonValue,
      },
    });
  }
}
