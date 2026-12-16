import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    const user = await this.prisma.user.create({
      data: {
        email,
        name: dto.name.trim(),
        passwordHash,
        timezone: dto.timezone?.trim() || 'UTC',
        preferences: {
          create: {
            dailyStudyMinutes: 180,
            preferredWindows: [
              { dayOfWeek: 1, startTime: '09:00', endTime: '12:00' },
              { dayOfWeek: 1, startTime: '18:00', endTime: '20:00' },
              { dayOfWeek: 2, startTime: '09:00', endTime: '12:00' },
              { dayOfWeek: 3, startTime: '09:00', endTime: '12:00' },
              { dayOfWeek: 4, startTime: '09:00', endTime: '12:00' },
              { dayOfWeek: 5, startTime: '09:00', endTime: '12:00' },
            ],
            trackBalance: { programmingPercent: 50, institutePercent: 50 },
          },
        },
      },
      include: { preferences: true },
    });

    await this.audit.record({
      userId: user.id,
      actor: user.email,
      action: 'AUTH_REGISTER',
      targetType: 'User',
      targetId: user.id,
    });

    const token = await this.signToken(user.id, user.email, user.name);
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        timezone: user.timezone,
        createdAt: user.createdAt.toISOString(),
        preferences: user.preferences,
      },
      accessToken: token,
    };
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { preferences: true },
    });

    if (!user || !user.passwordHash || user.deletedAt) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      await this.audit.record({
        userId: user.id,
        actor: email,
        action: 'AUTH_LOGIN_FAILED',
        targetType: 'User',
        targetId: user.id,
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    await this.audit.record({
      userId: user.id,
      actor: user.email,
      action: 'AUTH_LOGIN',
      targetType: 'User',
      targetId: user.id,
    });

    const token = await this.signToken(user.id, user.email, user.name);
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        timezone: user.timezone,
        createdAt: user.createdAt.toISOString(),
        preferences: user.preferences,
      },
      accessToken: token,
    };
  }

  private async signToken(userId: string, email: string, name: string): Promise<string> {
    return this.jwtService.signAsync(
      { sub: userId, email, name },
      {
        secret: this.config.get<string>('JWT_SECRET', 'dev-jwt-secret-change-me'),
        expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '7d') as never,
      },
    );
  }
}
