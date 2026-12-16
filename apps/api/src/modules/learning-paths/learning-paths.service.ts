import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateLearningPathDto,
  CreatePathStageDto,
  CreateTopicDto,
  UpdateTopicDto,
} from './dto/learning-paths.dto';

@Injectable()
export class LearningPathsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listForUser(userId: string, workspaceId?: string) {
    return this.prisma.learningPath.findMany({
      where: {
        deletedAt: null,
        workspace: { userId, deletedAt: null },
        ...(workspaceId ? { workspaceId } : {}),
      },
      include: {
        workspace: { select: { id: true, name: true, type: true } },
        stages: {
          orderBy: { orderIndex: 'asc' },
          include: {
            topics: { orderBy: { createdAt: 'asc' } },
          },
        },
      },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async getOwned(userId: string, pathId: string) {
    const path = await this.prisma.learningPath.findUnique({
      where: { id: pathId },
      include: {
        workspace: true,
        stages: {
          orderBy: { orderIndex: 'asc' },
          include: {
            topics: {
              orderBy: { createdAt: 'asc' },
              include: {
                resourceTopics: {
                  include: { resource: true },
                },
              },
            },
          },
        },
      },
    });
    if (!path || path.deletedAt || path.workspace.deletedAt) {
      throw new NotFoundException('Learning path not found');
    }
    if (path.workspace.userId !== userId) {
      throw new ForbiddenException('You do not have access to this learning path');
    }
    return path;
  }

  async createPath(userId: string, dto: CreateLearningPathDto) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: dto.workspaceId },
    });
    if (!workspace || workspace.deletedAt) {
      throw new NotFoundException('Workspace not found');
    }
    if (workspace.userId !== userId) {
      throw new ForbiddenException('You do not own this workspace');
    }

    const path = await this.prisma.learningPath.create({
      data: {
        workspaceId: dto.workspaceId,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? null,
        targetDate: dto.targetDate ? new Date(dto.targetDate) : null,
        priority: dto.priority ?? 3,
      },
      include: {
        workspace: { select: { id: true, name: true, type: true } },
        stages: true,
      },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'LEARNING_PATH_CREATED',
      targetType: 'LearningPath',
      targetId: path.id,
      metadata: { title: path.title, workspaceId: dto.workspaceId },
    });

    return path;
  }

  async addStage(userId: string, pathId: string, dto: CreatePathStageDto) {
    await this.getOwned(userId, pathId);
    return this.prisma.pathStage.create({
      data: {
        pathId,
        title: dto.title.trim(),
        orderIndex: dto.orderIndex,
        prerequisiteStageIds: dto.prerequisiteStageIds ?? [],
        milestoneLabel: dto.milestoneLabel?.trim() ?? null,
      },
      include: { topics: true },
    });
  }

  async addTopic(userId: string, stageId: string, dto: CreateTopicDto) {
    const stage = await this.prisma.pathStage.findUnique({
      where: { id: stageId },
      include: { path: { include: { workspace: true } } },
    });
    if (!stage || stage.path.deletedAt) {
      throw new NotFoundException('Path stage not found');
    }
    if (stage.path.workspace.userId !== userId) {
      throw new ForbiddenException('You do not own this stage');
    }

    return this.prisma.topic.create({
      data: {
        stageId,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? null,
        estimatedMinutes: dto.estimatedMinutes ?? 45,
        priority: dto.priority ?? 3,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
      },
    });
  }

  async updateTopic(userId: string, topicId: string, dto: UpdateTopicDto) {
    const topic = await this.prisma.topic.findUnique({
      where: { id: topicId },
      include: { stage: { include: { path: { include: { workspace: true } } } } },
    });
    if (!topic) {
      throw new NotFoundException('Topic not found');
    }
    if (topic.stage.path.workspace.userId !== userId) {
      throw new ForbiddenException('You do not own this topic');
    }

    return this.prisma.topic.update({
      where: { id: topicId },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
      },
    });
  }
}
