import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CourseRecommendationStatus } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { deduplicateCourses } from '../src/modules/discovery/course-source.adapter';
import { DiscoveryService } from '../src/modules/discovery/discovery.service';
import type { PrismaService } from '../src/common/prisma/prisma.service';
import type { AuditService } from '../src/modules/audit/audit.service';

describe('DiscoveryService & CourseSourceAdapter', () => {
  const createService = () => {
    const prisma = {
      courseRecommendation: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        upsert: vi.fn(),
        update: vi.fn(),
      },
      approval: { create: vi.fn() },
    } as unknown as PrismaService;
    const audit = { record: vi.fn() } as unknown as AuditService;
    return { prisma, audit, service: new DiscoveryService(prisma, audit) };
  };

  it('deduplicates course candidates by provider and externalId', () => {
    const list = deduplicateCourses([
      {
        provider: 'CNCF',
        externalId: 'lfs158',
        title: 'Intro to K8s',
        url: 'https://example.com/1',
        level: 'Intermediate',
        prerequisites: 'Linux',
        estimatedWorkload: '15h',
        relevance: 'DevOps',
        isVerified: true,
        sourceKind: 'OFFICIAL_OPEN_CATALOG',
        specialization: 'DevOps',
      },
      {
        provider: 'cncf',
        externalId: 'LFS158',
        title: 'Intro to K8s Duplicate',
        url: 'https://example.com/1',
        level: 'Intermediate',
        prerequisites: 'Linux',
        estimatedWorkload: '15h',
        relevance: 'DevOps',
        isVerified: true,
        sourceKind: 'OFFICIAL_OPEN_CATALOG',
        specialization: 'DevOps',
      },
    ]);
    expect(list).toHaveLength(1);
  });

  it('marks user-supplied course URLs as unverified and never triggers enrollment', async () => {
    const { prisma, service } = createService();
    (prisma.courseRecommendation.upsert as ReturnType<typeof vi.fn>).mockImplementation(
      async (arg: { create: Record<string, unknown> }) => arg.create,
    );

    const rec = await service.submitUserUrl('u-1', {
      title: 'Distributed Systems on Coursera',
      provider: 'Coursera',
      url: 'https://www.coursera.org/learn/distributed-systems',
    });

    expect(rec.isVerified).toBe(false);
    expect(rec.status).toBe(CourseRecommendationStatus.PENDING);
  });

  it('enforces ownership and records Approval on decision', async () => {
    const { prisma, audit, service } = createService();
    (prisma.courseRecommendation.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'rec-1',
      userId: 'u-2',
    });

    await expect(
      service.decide('u-1', 'rec-1', { decision: CourseRecommendationStatus.APPROVED }),
    ).rejects.toThrow(ForbiddenException);

    (prisma.courseRecommendation.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'rec-1',
      userId: 'u-1',
      title: 'LFS158',
      provider: 'CNCF',
    });
    await expect(
      service.decide('u-1', 'rec-1', { decision: CourseRecommendationStatus.PENDING }),
    ).rejects.toThrow(BadRequestException);

    (prisma.courseRecommendation.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'rec-1',
      status: CourseRecommendationStatus.APPROVED,
    });
    const res = await service.decide('u-1', 'rec-1', {
      decision: CourseRecommendationStatus.APPROVED,
    });
    expect(res.status).toBe(CourseRecommendationStatus.APPROVED);
    expect(prisma.approval.create).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'COURSE_APPROVED' }),
    );
  });
});
