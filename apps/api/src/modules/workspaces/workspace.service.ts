import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, WorkspaceType } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateWorkspaceDto, UpdateWorkspaceDto } from './dto/workspace.dto';

@Injectable()
export class WorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listForUser(userId: string, type?: WorkspaceType) {
    return this.prisma.workspace.findMany({
      where: {
        userId,
        deletedAt: null,
        ...(type ? { type } : {}),
      },
      include: {
        _count: {
          select: { learningPaths: true, resources: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOwned(userId: string, workspaceId: string) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: {
        learningPaths: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
        },
        resources: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!workspace || workspace.deletedAt) {
      throw new NotFoundException('Workspace not found');
    }
    if (workspace.userId !== userId) {
      throw new ForbiddenException('You do not have access to this workspace');
    }
    return workspace;
  }

  async create(userId: string, dto: CreateWorkspaceDto) {
    const workspace = await this.prisma.workspace.create({
      data: {
        userId,
        type: dto.type,
        name: dto.name.trim(),
        description: dto.description?.trim() ?? null,
        metadata: (dto.metadata ?? {}) as Prisma.InputJsonValue,
      },
      include: {
        _count: {
          select: { learningPaths: true, resources: true },
        },
      },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'WORKSPACE_CREATED',
      targetType: 'Workspace',
      targetId: workspace.id,
      metadata: { type: workspace.type, name: workspace.name },
    });

    return workspace;
  }

  async update(userId: string, workspaceId: string, dto: UpdateWorkspaceDto) {
    await this.getOwned(userId, workspaceId);
    return this.prisma.workspace.update({
      where: { id: workspaceId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.metadata !== undefined
          ? { metadata: dto.metadata as Prisma.InputJsonValue }
          : {}),
      },
    });
  }

  async softDelete(userId: string, workspaceId: string) {
    await this.getOwned(userId, workspaceId);
    await this.prisma.workspace.update({
      where: { id: workspaceId },
      data: { deletedAt: new Date() },
    });
    await this.audit.record({
      userId,
      actor: userId,
      action: 'WORKSPACE_DELETED',
      targetType: 'Workspace',
      targetId: workspaceId,
    });
    return { deleted: true, id: workspaceId };
  }
}
