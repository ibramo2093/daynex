import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

export interface RecordAuditInput {
  userId?: string | null;
  actor: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}

const REDACTED_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'encryptedRefreshToken',
  'secret',
  'authorization',
  'cookie',
]);

function sanitizeMetadata(input?: Record<string, unknown>): Prisma.InputJsonValue {
  if (!input) return {};
  const out: Record<string, Prisma.InputJsonValue> = {};
  for (const [key, value] of Object.entries(input)) {
    if (REDACTED_KEYS.has(key)) {
      out[key] = '[REDACTED]';
    } else if (value !== undefined) {
      out[key] = value as Prisma.InputJsonValue;
    }
  }
  return out;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: RecordAuditInput): Promise<void> {
    await this.prisma.auditEvent.create({
      data: {
        userId: input.userId ?? null,
        actor: input.actor,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        metadataJson: sanitizeMetadata(input.metadata),
      },
    });
  }

  async listForUser(userId: string, limit = 50) {
    return this.prisma.auditEvent.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 200),
    });
  }
}
