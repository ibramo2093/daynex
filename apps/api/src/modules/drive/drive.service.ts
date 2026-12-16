import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApprovalDecision,
  DriveConnectionStatus,
  DriveSyncStatus,
  Prisma,
  ProposalStatus,
} from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { encryptSecret } from '../../common/security/crypto.util';
import { AuditService } from '../audit/audit.service';
import { DriveSyncDto, ProposalDecisionDto } from './dto/drive.dto';

export interface IndexedDriveItemInput {
  fileId: string;
  mimeType: string;
  name: string;
  webViewLink?: string;
  checksum?: string;
  pageCount?: number;
}

export function classifyDriveFile(name: string, mimeType: string): {
  suggestedTrack: 'PROGRAMMING' | 'INSTITUTE';
  suggestedTopic: string;
  proposedFolder: string;
  proposedName: string;
} {
  const lower = name.toLowerCase();
  const isInstitute =
    /(lecture|syllabus|exam|midterm|final|chapter|ch\d+|cs-|os_|algorithms|homework|lab\d+)/i.test(
      lower,
    );

  const suggestedTrack = isInstitute ? 'INSTITUTE' : 'PROGRAMMING';
  const suggestedTopic = isInstitute
    ? 'Academic Coursework'
    : mimeType.includes('video')
      ? 'Video Tutorials'
      : 'Technical Reference';

  const cleanName = name.replace(/\s+/g, '_');
  const proposedFolder =
    suggestedTrack === 'INSTITUTE'
      ? '/DAYNEX/Institute/Course_Materials'
      : '/DAYNEX/Programming/References';

  return {
    suggestedTrack,
    suggestedTopic,
    proposedFolder,
    proposedName: cleanName,
  };
}

@Injectable()
export class DriveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async getStatus(userId: string) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID', '');
    const clientSecret = this.config.get<string>('GOOGLE_CLIENT_SECRET', '');
    const oauthConfigured = Boolean(clientId && clientSecret);

    const connection = await this.prisma.driveConnection.findFirst({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        provider: true,
        scopes: true,
        status: true,
        lastSyncStatus: true,
        lastSyncAt: true,
        lastSyncError: true,
        _count: { select: { files: true } },
      },
    });

    const pendingProposalsCount = await this.prisma.organizationProposal.count({
      where: { userId, status: ProposalStatus.PENDING },
    });

    return {
      oauthConfigured,
      requiredScope: this.config.get<string>(
        'GOOGLE_DRIVE_SCOPES',
        'https://www.googleapis.com/auth/drive.readonly',
      ),
      connection,
      pendingProposalsCount,
    };
  }

  async startOAuthFlow(userId: string) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID', '');
    const redirectUri = this.config.get<string>(
      'GOOGLE_REDIRECT_URI',
      'http://localhost:3001/api/v1/integrations/google-drive/callback',
    );
    const scope = this.config.get<string>(
      'GOOGLE_DRIVE_SCOPES',
      'https://www.googleapis.com/auth/drive.readonly',
    );

    if (!clientId) {
      throw new ServiceUnavailableException(
        'Google Drive OAuth is not configured on this server (missing GOOGLE_CLIENT_ID).',
      );
    }

    const state = randomBytes(16).toString('hex');
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope,
      access_type: 'offline',
      prompt: 'consent',
      state,
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'DRIVE_OAUTH_STARTED',
      targetType: 'DriveConnection',
      metadata: { scope },
    });

    return {
      authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      scopes: [scope],
    };
  }

  async storeEncryptedToken(userId: string, refreshToken: string, scopes: string[]) {
    const key = this.config.get<string>(
      'ENCRYPTION_KEY',
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    );
    const encryptedRefreshToken = encryptSecret(refreshToken, key);

    const existing = await this.prisma.driveConnection.findFirst({ where: { userId } });
    const conn = existing
      ? await this.prisma.driveConnection.update({
          where: { id: existing.id },
          data: {
            encryptedRefreshToken,
            scopes,
            status: DriveConnectionStatus.CONNECTED,
          },
          select: { id: true, status: true, scopes: true },
        })
      : await this.prisma.driveConnection.create({
          data: {
            userId,
            encryptedRefreshToken,
            scopes,
            status: DriveConnectionStatus.CONNECTED,
          },
          select: { id: true, status: true, scopes: true },
        });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'DRIVE_CONNECTED',
      targetType: 'DriveConnection',
      targetId: conn.id,
      metadata: { scopes },
    });

    return conn;
  }

  async syncAuthorizedFiles(userId: string, dto: DriveSyncDto) {
    const conn = await this.prisma.driveConnection.findFirst({
      where: { userId, status: DriveConnectionStatus.CONNECTED },
    });

    if (!conn && !dto.useDevFixture) {
      throw new ServiceUnavailableException(
        'No connected Google Drive account. Connect Google Drive via OAuth before syncing.',
      );
    }

    // Never fake real Drive sync: fixture mode is explicitly marked as local dev fixture
    if (!conn && dto.useDevFixture) {
      if (this.config.get<string>('NODE_ENV') === 'production') {
        throw new ForbiddenException('Development fixture sync is disabled in production');
      }
      const fixtureConn =
        (await this.prisma.driveConnection.findFirst({ where: { userId } })) ??
        (await this.prisma.driveConnection.create({
          data: {
            userId,
            provider: 'dev-fixture',
            scopes: ['fixture.readonly'],
            status: DriveConnectionStatus.CONNECTED,
          },
        }));

      const fixtureItems: IndexedDriveItemInput[] = [
        {
          fileId: 'fixture-os-ch3',
          mimeType: 'application/pdf',
          name: 'CS301 Lecture 03 Virtual Memory.pdf',
          webViewLink: 'https://drive.google.com/file/d/fixture-os-ch3/view',
          checksum: 'sha256-os-ch3',
          pageCount: 28,
        },
        {
          fileId: 'fixture-k8s-guide',
          mimeType: 'application/pdf',
          name: 'Kubernetes Networking Deep Dive.pdf',
          webViewLink: 'https://drive.google.com/file/d/fixture-k8s-guide/view',
          checksum: 'sha256-k8s-guide',
          pageCount: 42,
        },
        {
          fileId: 'fixture-k8s-dup',
          mimeType: 'application/pdf',
          name: 'Kubernetes Networking Deep Dive (Copy).pdf',
          webViewLink: 'https://drive.google.com/file/d/fixture-k8s-dup/view',
          checksum: 'sha256-k8s-guide',
          pageCount: 42,
        },
      ];

      return this.indexDriveItems(userId, fixtureConn.id, fixtureItems, true);
    }

    // Real connected Drive sync would paginate Google Drive v3 API with decrypted token
    throw new ServiceUnavailableException(
      'Live Google Drive API sync requires active OAuth token exchange.',
    );
  }

  async indexDriveItems(
    userId: string,
    connectionId: string,
    items: IndexedDriveItemInput[],
    isFixture = false,
  ) {
    const seenChecksums = new Set<string>();
    let indexedCount = 0;
    let duplicateCount = 0;

    for (const item of items) {
      const isDuplicate = Boolean(item.checksum && seenChecksums.has(item.checksum));
      if (item.checksum) seenChecksums.add(item.checksum);
      if (isDuplicate) duplicateCount++;

      const classification = classifyDriveFile(item.name, item.mimeType);

      await this.prisma.driveFileIndex.upsert({
        where: {
          connectionId_fileId: { connectionId, fileId: item.fileId },
        },
        update: {
          name: item.name,
          mimeType: item.mimeType,
          webViewLink: item.webViewLink ?? null,
          checksum: item.checksum ?? null,
          pageCount: item.pageCount ?? null,
          isDuplicate,
          suggestedTrack: classification.suggestedTrack,
          suggestedTopic: classification.suggestedTopic,
          indexedAt: new Date(),
        },
        create: {
          connectionId,
          fileId: item.fileId,
          name: item.name,
          mimeType: item.mimeType,
          webViewLink: item.webViewLink ?? null,
          checksum: item.checksum ?? null,
          pageCount: item.pageCount ?? null,
          isDuplicate,
          suggestedTrack: classification.suggestedTrack,
          suggestedTopic: classification.suggestedTopic,
        },
      });

      const existingProposal = await this.prisma.organizationProposal.findFirst({
        where: { userId, fileId: item.fileId, status: ProposalStatus.PENDING },
      });

      if (!existingProposal) {
        await this.prisma.organizationProposal.create({
          data: {
            userId,
            fileId: item.fileId,
            currentName: item.name,
            proposedName: isDuplicate
              ? `[DUPLICATE_REVIEW]_${classification.proposedName}`
              : classification.proposedName,
            proposedFolder: classification.proposedFolder,
            rationale: isDuplicate
              ? 'Duplicate checksum detected; review before archiving or removing.'
              : `Classified as ${classification.suggestedTrack} (${classification.suggestedTopic})`,
            rollbackMeta: {
              originalName: item.name,
              isFixture,
            } as Prisma.InputJsonValue,
          },
        });
      }

      indexedCount++;
    }

    await this.prisma.driveConnection.update({
      where: { id: connectionId },
      data: {
        lastSyncStatus: DriveSyncStatus.SUCCEEDED,
        lastSyncAt: new Date(),
        lastSyncError: null,
      },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: isFixture ? 'DRIVE_FIXTURE_SYNCED' : 'DRIVE_SYNCED',
      targetType: 'DriveConnection',
      targetId: connectionId,
      metadata: { indexedCount, duplicateCount },
    });

    return { indexedCount, duplicateCount, isFixture };
  }

  async listFiles(userId: string) {
    return this.prisma.driveFileIndex.findMany({
      where: { connection: { userId } },
      orderBy: { indexedAt: 'desc' },
    });
  }

  async listProposals(userId: string) {
    return this.prisma.organizationProposal.findMany({
      where: { userId },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async decideProposal(
    userId: string,
    proposalId: string,
    decision: ApprovalDecision,
    dto: ProposalDecisionDto,
  ) {
    const proposal = await this.prisma.organizationProposal.findUnique({
      where: { id: proposalId },
    });
    if (!proposal) throw new NotFoundException('Organization proposal not found');
    if (proposal.userId !== userId) {
      throw new ForbiddenException('You do not own this proposal');
    }
    if (proposal.status !== ProposalStatus.PENDING) {
      throw new BadRequestException('Proposal has already been decided');
    }

    const nextStatus =
      decision === ApprovalDecision.APPROVED
        ? ProposalStatus.APPROVED
        : ProposalStatus.REJECTED;

    const updated = await this.prisma.organizationProposal.update({
      where: { id: proposalId },
      data: { status: nextStatus },
    });

    await this.prisma.approval.create({
      data: {
        userId,
        actionType: 'DRIVE_ORGANIZATION',
        targetId: proposalId,
        decision,
        note: dto.note?.trim() ?? null,
      },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action:
        decision === ApprovalDecision.APPROVED
          ? 'DRIVE_PROPOSAL_APPROVED'
          : 'DRIVE_PROPOSAL_REJECTED',
      targetType: 'OrganizationProposal',
      targetId: proposalId,
      metadata: {
        fileId: proposal.fileId,
        proposedName: proposal.proposedName,
        proposedFolder: proposal.proposedFolder,
      },
    });

    return updated;
  }

  async disconnect(userId: string) {
    await this.prisma.driveConnection.updateMany({
      where: { userId },
      data: {
        encryptedRefreshToken: null,
        status: DriveConnectionStatus.DISCONNECTED,
      },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'DRIVE_DISCONNECTED',
      targetType: 'DriveConnection',
    });

    return { disconnected: true };
  }
}
