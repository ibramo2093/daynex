import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true },
    });
    if (!user || user.deletedAt) {
      throw new NotFoundException('User not found');
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      timezone: user.timezone,
      createdAt: user.createdAt.toISOString(),
      preferences: user.preferences,
    };
  }

  async updatePreferences(userId: string, dto: UpdatePreferencesDto) {
    if (
      dto.trackBalance &&
      dto.trackBalance.programmingPercent + dto.trackBalance.institutePercent !== 100
    ) {
      throw new BadRequestException('Track balance percentages must sum to 100');
    }

    if (dto.timezone) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { timezone: dto.timezone },
      });
    }

    const existing = await this.prisma.userPreference.findUnique({
      where: { userId },
    });

    if (!existing) {
      await this.prisma.userPreference.create({
        data: {
          userId,
          dailyStudyMinutes: dto.dailyStudyMinutes ?? 180,
          preferredWindows: (dto.preferredWindows ?? []) as unknown as Prisma.InputJsonValue,
          trackBalance: (dto.trackBalance ?? {
            programmingPercent: 50,
            institutePercent: 50,
          }) as unknown as Prisma.InputJsonValue,
        },
      });
    } else {
      await this.prisma.userPreference.update({
        where: { userId },
        data: {
          ...(dto.dailyStudyMinutes !== undefined
            ? { dailyStudyMinutes: dto.dailyStudyMinutes }
            : {}),
          ...(dto.preferredWindows !== undefined
            ? {
                preferredWindows:
                  dto.preferredWindows as unknown as Prisma.InputJsonValue,
              }
            : {}),
          ...(dto.trackBalance !== undefined
            ? { trackBalance: dto.trackBalance as unknown as Prisma.InputJsonValue }
            : {}),
        },
      });
    }

    return this.getMe(userId);
  }
}
