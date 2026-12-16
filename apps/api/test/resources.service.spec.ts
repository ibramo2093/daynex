import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ResourceType } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import {
  ResourcesService,
  splitPagesIntoRanges,
} from '../src/modules/resources/resources.service';
import { validateInclusivePageRange } from '../src/modules/study-sessions/study-sessions.service';
import type { PrismaService } from '../src/common/prisma/prisma.service';
import type { AuditService } from '../src/modules/audit/audit.service';

describe('ResourcesService & PDF/Video validation', () => {
  const createService = () => {
    const prisma = {
      workspace: { findUnique: vi.fn() },
      resource: { findUnique: vi.fn(), create: vi.fn() },
    } as unknown as PrismaService;
    const audit = { record: vi.fn() } as unknown as AuditService;
    return { prisma, audit, service: new ResourcesService(prisma, audit) };
  };

  it('splits a 45-page PDF into 3 daily 15-page ranges (1-15, 16-30, 31-45)', () => {
    const ranges = splitPagesIntoRanges(45, 15);
    expect(ranges).toEqual([
      { dayIndex: 1, startPage: 1, endPage: 15 },
      { dayIndex: 2, startPage: 16, endPage: 30 },
      { dayIndex: 3, startPage: 31, endPage: 45 },
    ]);
  });

  it('rejects page ranges exceeding document pageCount', () => {
    expect(() => validateInclusivePageRange(1, 50, 40)).toThrow(BadRequestException);
    expect(() => validateInclusivePageRange(20, 10, 40)).toThrow(BadRequestException);
  });

  it('rejects non-PDF upload magic bytes', async () => {
    const { prisma, service } = createService();
    (prisma.workspace.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'ws-1',
      userId: 'u-1',
      deletedAt: null,
    });

    await expect(
      service.uploadPdf('u-1', 'ws-1', {
        originalname: 'fake.pdf',
        mimetype: 'application/pdf',
        size: 100,
        buffer: Buffer.from('MZ-not-a-pdf'),
      }),
    ).rejects.toThrow(/valid PDF/);
  });

  it('requires canonicalUrl for VIDEO resources and blocks non-owners', async () => {
    const { prisma, service } = createService();
    (prisma.workspace.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'ws-1',
      userId: 'u-1',
      deletedAt: null,
    });

    await expect(
      service.createResource('u-1', {
        workspaceId: 'ws-1',
        type: ResourceType.VIDEO,
        title: 'MIT Distributed Systems Lecture 1',
      }),
    ).rejects.toThrow(BadRequestException);

    (prisma.workspace.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'ws-other',
      userId: 'u-2',
      deletedAt: null,
    });

    await expect(
      service.createResource('u-1', {
        workspaceId: 'ws-other',
        type: ResourceType.VIDEO,
        title: 'Lecture',
        canonicalUrl: 'https://example.com/v1',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
