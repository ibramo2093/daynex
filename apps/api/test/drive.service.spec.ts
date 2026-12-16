import { ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApprovalDecision, ProposalStatus } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { DriveService, classifyDriveFile } from '../src/modules/drive/drive.service';
import type { PrismaService } from '../src/common/prisma/prisma.service';
import type { AuditService } from '../src/modules/audit/audit.service';

describe('DriveService & Intelligence', () => {
  const createService = (env: Record<string, string> = {}) => {
    const prisma = {
      driveConnection: {
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      driveFileIndex: { upsert: vi.fn(), findMany: vi.fn() },
      organizationProposal: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        count: vi.fn(),
      },
      approval: { create: vi.fn() },
    } as unknown as PrismaService;
    const audit = { record: vi.fn() } as unknown as AuditService;
    const config = new ConfigService({
      ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      ...env,
    });
    return { prisma, audit, service: new DriveService(prisma, config, audit) };
  };

  it('never fakes a live sync when OAuth is not connected', async () => {
    const { prisma, service } = createService();
    (prisma.driveConnection.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    await expect(service.syncAuthorizedFiles('u-1', {})).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('encrypts refresh token at rest and never returns it', async () => {
    const { prisma, service } = createService();
    (prisma.driveConnection.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    (prisma.driveConnection.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'conn-1',
      status: 'CONNECTED',
      scopes: ['https://www.googleapis.com/auth/drive.readonly'],
    });

    const result = await service.storeEncryptedToken('u-1', '1//secret-refresh', [
      'https://www.googleapis.com/auth/drive.readonly',
    ]);

    const createCall = (prisma.driveConnection.create as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    expect(createCall.data.encryptedRefreshToken).not.toContain('1//secret-refresh');
    expect(JSON.stringify(result)).not.toContain('secret-refresh');
  });

  it('classifies academic vs programming files deterministically', () => {
    expect(classifyDriveFile('CS301 Lecture 03.pdf', 'application/pdf').suggestedTrack).toBe(
      'INSTITUTE',
    );
    expect(classifyDriveFile('Kubernetes Networking.pdf', 'application/pdf').suggestedTrack).toBe(
      'PROGRAMMING',
    );
  });

  it('enforces ownership and records Approval + AuditEvent on proposal approval', async () => {
    const { prisma, audit, service } = createService();
    (prisma.organizationProposal.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'prop-1',
      userId: 'u-2',
      status: ProposalStatus.PENDING,
    });

    await expect(
      service.decideProposal('u-1', 'prop-1', ApprovalDecision.APPROVED, {}),
    ).rejects.toThrow(ForbiddenException);

    (prisma.organizationProposal.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'prop-1',
      userId: 'u-1',
      fileId: 'f-1',
      proposedName: 'Clean_Name.pdf',
      proposedFolder: '/DAYNEX/Institute',
      status: ProposalStatus.PENDING,
    });
    (prisma.organizationProposal.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'prop-1',
      status: ProposalStatus.APPROVED,
    });

    const approved = await service.decideProposal('u-1', 'prop-1', ApprovalDecision.APPROVED, {
      note: 'Looks good',
    });
    expect(approved.status).toBe(ProposalStatus.APPROVED);
    expect(prisma.approval.create).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'DRIVE_PROPOSAL_APPROVED' }),
    );
  });
});
