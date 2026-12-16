import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StudySessionOutcome, StudyTaskStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CompleteStudySessionDto,
  CreateStudyTaskDto,
  StartStudySessionDto,
} from './dto/study-sessions.dto';

export function validateInclusivePageRange(
  startPage: number | undefined,
  endPage: number | undefined,
  pageCount: number | null | undefined,
): void {
  if (startPage === undefined && endPage === undefined) return;
  if (startPage === undefined || endPage === undefined) {
    throw new BadRequestException('Both startPage and endPage must be provided together');
  }
  if (startPage < 1 || endPage < startPage) {
    throw new BadRequestException('Invalid page range: startPage must be >= 1 and <= endPage');
  }
  if (pageCount != null && endPage > pageCount) {
    throw new BadRequestException(
      `Page range (${startPage}-${endPage}) exceeds document page count (${pageCount})`,
    );
  }
}

@Injectable()
export class StudySessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listTasks(userId: string) {
    return this.prisma.studyTask.findMany({
      where: { userId },
      include: {
        topic: { select: { id: true, title: true } },
        resource: { select: { id: true, title: true, type: true, canonicalUrl: true, pageCount: true } },
        sessions: { orderBy: { startedAt: 'desc' }, take: 3 },
      },
      orderBy: [{ status: 'asc' }, { dueAt: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createTask(userId: string, dto: CreateStudyTaskDto) {
    let pageCount: number | null = null;

    if (dto.resourceId) {
      const resource = await this.prisma.resource.findUnique({
        where: { id: dto.resourceId },
        include: { workspace: true },
      });
      if (!resource || resource.deletedAt) {
        throw new NotFoundException('Resource not found');
      }
      if (resource.workspace.userId !== userId) {
        throw new ForbiddenException('You do not own this resource');
      }
      pageCount = resource.pageCount;
    }

    if (dto.topicId) {
      const topic = await this.prisma.topic.findUnique({
        where: { id: dto.topicId },
        include: { stage: { include: { path: { include: { workspace: true } } } } },
      });
      if (!topic) {
        throw new NotFoundException('Topic not found');
      }
      if (topic.stage.path.workspace.userId !== userId) {
        throw new ForbiddenException('You do not own this topic');
      }
    }

    validateInclusivePageRange(dto.startPage, dto.endPage, pageCount);

    return this.prisma.studyTask.create({
      data: {
        userId,
        topicId: dto.topicId ?? null,
        resourceId: dto.resourceId ?? null,
        title: dto.title.trim(),
        startPage: dto.startPage ?? null,
        endPage: dto.endPage ?? null,
        estimatedMinutes: dto.estimatedMinutes ?? 45,
        priority: dto.priority ?? 3,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
        isRevision: dto.isRevision ?? false,
      },
    });
  }

  async startSession(userId: string, dto: StartStudySessionDto) {
    const task = await this.prisma.studyTask.findUnique({ where: { id: dto.taskId } });
    if (!task) {
      throw new NotFoundException('Study task not found');
    }
    if (task.userId !== userId) {
      throw new ForbiddenException('You do not own this study task');
    }

    await this.prisma.studyTask.update({
      where: { id: task.id },
      data: { status: StudyTaskStatus.IN_PROGRESS },
    });

    const session = await this.prisma.studySession.create({
      data: {
        taskId: task.id,
        startedAt: new Date(),
      },
      include: { task: true },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'STUDY_SESSION_STARTED',
      targetType: 'StudySession',
      targetId: session.id,
      metadata: { taskId: task.id },
    });

    return session;
  }

  async completeSession(userId: string, sessionId: string, dto: CompleteStudySessionDto) {
    const session = await this.prisma.studySession.findUnique({
      where: { id: sessionId },
      include: { task: true },
    });
    if (!session) {
      throw new NotFoundException('Study session not found');
    }
    if (session.task.userId !== userId) {
      throw new ForbiddenException('You do not own this study session');
    }

    const endedAt = new Date();
    const computedSeconds =
      dto.durationSeconds ??
      Math.max(1, Math.round((endedAt.getTime() - session.startedAt.getTime()) / 1000));

    const updatedSession = await this.prisma.studySession.update({
      where: { id: sessionId },
      data: {
        endedAt,
        durationSeconds: computedSeconds,
        notes: dto.notes?.trim() ?? null,
        outcome: dto.outcome,
      },
    });

    const nextTaskStatus =
      dto.outcome === StudySessionOutcome.COMPLETED
        ? StudyTaskStatus.COMPLETED
        : dto.outcome === StudySessionOutcome.SKIPPED
          ? StudyTaskStatus.SKIPPED
          : StudyTaskStatus.PENDING;

    await this.prisma.studyTask.update({
      where: { id: session.taskId },
      data: {
        status: nextTaskStatus,
        ...(dto.pagesCompleted !== undefined
          ? { pagesCompleted: dto.pagesCompleted }
          : {}),
      },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'STUDY_SESSION_FINISHED',
      targetType: 'StudySession',
      targetId: sessionId,
      metadata: { outcome: dto.outcome, durationSeconds: computedSeconds },
    });

    return updatedSession;
  }
}
