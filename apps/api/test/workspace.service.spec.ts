import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { WorkspaceType } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { WorkspaceService } from '../src/modules/workspaces/workspace.service';
import type { PrismaService } from '../src/common/prisma/prisma.service';
import type { AuditService } from '../src/modules/audit/audit.service';

describe('WorkspaceService', () => {
  const createService = () => {
    const prisma = {
      workspace: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
    } as unknown as PrismaService;
    const audit = { record: vi.fn() } as unknown as AuditService;
    return { prisma, audit, service: new WorkspaceService(prisma, audit) };
  };

  it('creates a workspace scoped to the authenticated user and logs audit event', async () => {
    const { prisma, audit, service } = createService();
    (prisma.workspace.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'ws-1',
      userId: 'user-1',
      type: WorkspaceType.PROGRAMMING,
      name: 'Cloud Engineering',
      description: 'AWS & Kubernetes',
      _count: { learningPaths: 0, resources: 0 },
    });

    const created = await service.create('user-1', {
      type: WorkspaceType.PROGRAMMING,
      name: 'Cloud Engineering',
      description: 'AWS & Kubernetes',
    });

    expect(created.id).toBe('ws-1');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        action: 'WORKSPACE_CREATED',
        targetId: 'ws-1',
      }),
    );
  });

  it('prevents IDOR by throwing ForbiddenException when accessing another user workspace', async () => {
    const { prisma, service } = createService();
    (prisma.workspace.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'ws-other',
      userId: 'user-2',
      deletedAt: null,
    });

    await expect(service.getOwned('user-1', 'ws-other')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('throws NotFoundException for soft-deleted workspace', async () => {
    const { prisma, service } = createService();
    (prisma.workspace.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'ws-del',
      userId: 'user-1',
      deletedAt: new Date(),
    });

    await expect(service.getOwned('user-1', 'ws-del')).rejects.toThrow(
      NotFoundException,
    );
  });
});
