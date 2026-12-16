import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../src/modules/auth/auth.service';
import type { PrismaService } from '../src/common/prisma/prisma.service';
import type { AuditService } from '../src/modules/audit/audit.service';

describe('AuthService', () => {
  const createDeps = () => {
    const prisma = {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
    } as unknown as PrismaService;
    const audit = { record: vi.fn() } as unknown as AuditService;
    const jwt = new JwtService({ secret: 'test-secret' });
    const config = new ConfigService({ JWT_SECRET: 'test-secret', JWT_EXPIRES_IN: '1d' });
    const service = new AuthService(prisma, jwt, config, audit);
    return { prisma, audit, service };
  };

  it('registers a new user with Argon2id hash and records audit event', async () => {
    const { prisma, audit, service } = createDeps();
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    (prisma.user.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'user-1',
      email: 'alex@daynex.local',
      name: 'Alex',
      timezone: 'UTC',
      createdAt: new Date('2026-12-16T00:00:00Z'),
      preferences: null,
    });

    const result = await service.register({
      email: 'Alex@daynex.local',
      name: 'Alex',
      password: 'Password123!',
    });

    expect(result.user.email).toBe('alex@daynex.local');
    expect(result.accessToken).toBeTruthy();
    const createArg = (prisma.user.create as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    expect(createArg.data.passwordHash).toMatch(/^\$argon2id\$/);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AUTH_REGISTER', userId: 'user-1' }),
    );
  });

  it('rejects duplicate email registration', async () => {
    const { prisma, service } = createDeps();
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'existing' });

    await expect(
      service.register({
        email: 'alex@daynex.local',
        name: 'Alex',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects invalid login credentials', async () => {
    const { prisma, service } = createDeps();
    (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    await expect(
      service.login({ email: 'missing@daynex.local', password: 'Password123!' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
