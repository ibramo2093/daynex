import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApprovalDecision,
  CourseRecommendationStatus,
  Prisma,
} from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CuratedOpenCatalogAdapter,
  deduplicateCourses,
} from './course-source.adapter';
import {
  CourseDecisionDto,
  RefreshDiscoveryDto,
  SubmitCourseUrlDto,
} from './dto/discovery.dto';

@Injectable()
export class DiscoveryService {
  private readonly openCatalog = new CuratedOpenCatalogAdapter();

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listRecommendations(userId: string) {
    return this.prisma.courseRecommendation.findMany({
      where: { userId },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async refreshForSpecialization(userId: string, dto: RefreshDiscoveryDto) {
    const raw = await this.openCatalog.search(dto.specialization);
    const candidates = deduplicateCourses(raw);
    const saved = [];

    for (const c of candidates) {
      const rec = await this.prisma.courseRecommendation.upsert({
        where: {
          userId_provider_externalId: {
            userId,
            provider: c.provider,
            externalId: c.externalId,
          },
        },
        update: {
          title: c.title,
          url: c.url,
          level: c.level,
          prerequisites: c.prerequisites,
          estimatedWorkload: c.estimatedWorkload,
          relevance: c.relevance,
          isVerified: c.isVerified,
        },
        create: {
          userId,
          provider: c.provider,
          externalId: c.externalId,
          title: c.title,
          url: c.url,
          level: c.level,
          prerequisites: c.prerequisites,
          estimatedWorkload: c.estimatedWorkload,
          relevance: c.relevance,
          isVerified: c.isVerified,
          metadataJson: {
            sourceKind: c.sourceKind,
            specialization: c.specialization,
          } as Prisma.InputJsonValue,
          status: CourseRecommendationStatus.PENDING,
        },
      });
      saved.push(rec);
    }

    await this.audit.record({
      userId,
      actor: userId,
      action: 'COURSE_DISCOVERY_REFRESHED',
      targetType: 'CourseRecommendation',
      metadata: { specialization: dto.specialization, count: saved.length },
    });

    return saved;
  }

  async submitUserUrl(userId: string, dto: SubmitCourseUrlDto) {
    const externalId = createHash('sha256').update(dto.url.trim()).digest('hex').slice(0, 24);
    const rec = await this.prisma.courseRecommendation.upsert({
      where: {
        userId_provider_externalId: {
          userId,
          provider: dto.provider.trim(),
          externalId,
        },
      },
      update: {
        title: dto.title.trim(),
        url: dto.url.trim(),
      },
      create: {
        userId,
        provider: dto.provider.trim(),
        externalId,
        title: dto.title.trim(),
        url: dto.url.trim(),
        level: dto.level?.trim() ?? 'Unspecified',
        prerequisites: dto.prerequisites?.trim() ?? 'Inspect provider page',
        estimatedWorkload: dto.estimatedWorkload?.trim() ?? 'Unverified',
        relevance:
          dto.relevance?.trim() ??
          'User-submitted course URL; inspect provider page to verify availability and pricing.',
        isVerified: false,
        metadataJson: {
          sourceKind: 'USER_SUPPLIED_URL',
          note: 'Unverified external metadata; no automated enrollment permitted.',
        } as Prisma.InputJsonValue,
        status: CourseRecommendationStatus.PENDING,
      },
    });

    return rec;
  }

  async decide(userId: string, id: string, dto: CourseDecisionDto) {
    const rec = await this.prisma.courseRecommendation.findUnique({ where: { id } });
    if (!rec) throw new NotFoundException('Course recommendation not found');
    if (rec.userId !== userId) {
      throw new ForbiddenException('You do not own this recommendation');
    }
    if (dto.decision === CourseRecommendationStatus.PENDING) {
      throw new BadRequestException('Decision must be APPROVED, REJECTED, SAVED, or DISMISSED');
    }

    const updated = await this.prisma.courseRecommendation.update({
      where: { id },
      data: { status: dto.decision },
    });

    if (
      dto.decision === CourseRecommendationStatus.APPROVED ||
      dto.decision === CourseRecommendationStatus.REJECTED
    ) {
      await this.prisma.approval.create({
        data: {
          userId,
          actionType: 'COURSE_RECOMMENDATION',
          targetId: id,
          decision:
            dto.decision === CourseRecommendationStatus.APPROVED
              ? ApprovalDecision.APPROVED
              : ApprovalDecision.REJECTED,
          note: dto.note?.trim() ?? null,
        },
      });
    }

    await this.audit.record({
      userId,
      actor: userId,
      action: `COURSE_${dto.decision}`,
      targetType: 'CourseRecommendation',
      targetId: id,
      metadata: { title: rec.title, provider: rec.provider },
    });

    return updated;
  }
}
