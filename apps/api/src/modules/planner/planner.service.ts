import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DailyPlanStatus, Prisma, StudyTaskStatus, WorkspaceType } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { GeneratePlanDto } from './dto/planner.dto';
import {
  CandidateStudyTask,
  generateScheduleProposal,
  parseHHMMToMinutes,
  TimeWindowMinutes,
} from './scheduler.engine';

interface PreferredWindowJson {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

@Injectable()
export class PlannerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async generatePlan(userId: string, dto: GeneratePlanDto) {
    const planDateStr = (dto.planDate ?? new Date().toISOString()).slice(0, 10);
    const planDateObj = new Date(`${planDateStr}T00:00:00.000Z`);
    const dayOfWeek = planDateObj.getUTCDay();

    const pref = await this.prisma.userPreference.findUnique({ where: { userId } });
    const rawWindows = (pref?.preferredWindows as unknown as PreferredWindowJson[]) ?? [];
    const matchingWindows = rawWindows
      .filter((w) => w.dayOfWeek === dayOfWeek)
      .map((w) => ({
        startMinute: parseHHMMToMinutes(w.startTime),
        endMinute: parseHHMMToMinutes(w.endTime),
      }));

    const availableWindows: TimeWindowMinutes[] =
      matchingWindows.length > 0
        ? matchingWindows
        : [{ startMinute: 9 * 60, endMinute: 12 * 60 }];

    const dailyStudyMinutes = dto.overrideDailyMinutes ?? pref?.dailyStudyMinutes ?? 180;
    const trackBalance = (pref?.trackBalance as {
      programmingPercent: number;
      institutePercent: number;
    } | null) ?? { programmingPercent: 50, institutePercent: 50 };

    const existingCommitments = (dto.existingCommitments ?? []).map((c) => ({
      startMinute: parseHHMMToMinutes(c.startTime),
      endMinute: parseHHMMToMinutes(c.endTime),
    }));

    const tasks = await this.prisma.studyTask.findMany({
      where: {
        userId,
        status: { in: [StudyTaskStatus.PENDING, StudyTaskStatus.MISSED] },
      },
      include: {
        resource: true,
        topic: {
          include: {
            stage: {
              include: {
                path: {
                  include: {
                    workspace: true,
                    stages: { include: { topics: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    const candidates: CandidateStudyTask[] = tasks.map((task) => {
      let workspaceType: WorkspaceType = WorkspaceType.PROGRAMMING;
      let prerequisitesCompleted = true;

      if (task.topic) {
        workspaceType = task.topic.stage.path.workspace.type;
        const prereqIds = task.topic.stage.prerequisiteStageIds;
        if (prereqIds.length > 0) {
          const allStages = task.topic.stage.path.stages;
          for (const pid of prereqIds) {
            const prereqStage = allStages.find((s) => s.id === pid);
            if (prereqStage) {
              const allDone = prereqStage.topics.every((t) => t.status === 'COMPLETED');
              if (!allDone) {
                prerequisitesCompleted = false;
                break;
              }
            }
          }
        }
      } else if (task.resource) {
        // Fallback if linked directly to a resource
        workspaceType = WorkspaceType.PROGRAMMING;
      }

      return {
        id: task.id,
        title: task.title,
        workspaceType,
        estimatedMinutes: task.estimatedMinutes,
        priority: task.priority,
        dueAt: task.dueAt,
        isRevision: task.isRevision,
        prerequisitesCompleted,
        startPage: task.startPage,
        endPage: task.endPage,
        pageCount: task.resource?.pageCount ?? null,
      };
    });

    const proposal = generateScheduleProposal({
      planDate: planDateStr,
      availableWindows,
      dailyStudyMinutes,
      trackBalance,
      existingCommitments,
      candidateTasks: candidates,
    });

    const plan = await this.prisma.dailyPlan.create({
      data: {
        userId,
        planDate: planDateObj,
        status: DailyPlanStatus.PROPOSED,
        warnings: proposal.warnings as unknown as Prisma.InputJsonValue,
        unscheduled: proposal.unscheduled as unknown as Prisma.InputJsonValue,
        items: {
          create: proposal.items.map((item) => ({
            taskId: item.taskId,
            title: item.title,
            workspaceType: item.workspaceType,
            scheduledStart: item.scheduledStart,
            scheduledEnd: item.scheduledEnd,
            estimatedMinutes: item.estimatedMinutes,
            reason: item.reason,
            isBreak: item.isBreak,
            orderIndex: item.orderIndex,
          })),
        },
      },
      include: {
        items: { orderBy: { orderIndex: 'asc' } },
      },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'DAILY_PLAN_PROPOSED',
      targetType: 'DailyPlan',
      targetId: plan.id,
      metadata: { planDate: planDateStr, itemCount: plan.items.length },
    });

    return plan;
  }

  async getToday(userId: string) {
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayDate = new Date(`${todayStr}T00:00:00.000Z`);

    return this.prisma.dailyPlan.findFirst({
      where: {
        userId,
        planDate: todayDate,
        status: { in: [DailyPlanStatus.CONFIRMED, DailyPlanStatus.PROPOSED] },
      },
      include: {
        items: {
          orderBy: { orderIndex: 'asc' },
          include: {
            task: {
              include: { resource: { select: { id: true, title: true, type: true, canonicalUrl: true } } },
            },
          },
        },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async confirmPlan(userId: string, planId: string) {
    const plan = await this.prisma.dailyPlan.findUnique({ where: { id: planId } });
    if (!plan) {
      throw new NotFoundException('Daily plan not found');
    }
    if (plan.userId !== userId) {
      throw new ForbiddenException('You do not own this daily plan');
    }

    const updated = await this.prisma.dailyPlan.update({
      where: { id: planId },
      data: {
        status: DailyPlanStatus.CONFIRMED,
        confirmedAt: new Date(),
      },
      include: { items: { orderBy: { orderIndex: 'asc' } } },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'DAILY_PLAN_CONFIRMED',
      targetType: 'DailyPlan',
      targetId: planId,
    });

    return updated;
  }

  async removePlanItem(userId: string, planId: string, itemId: string) {
    const plan = await this.prisma.dailyPlan.findUnique({ where: { id: planId } });
    if (!plan) throw new NotFoundException('Daily plan not found');
    if (plan.userId !== userId) throw new ForbiddenException('You do not own this plan');

    await this.prisma.dailyPlanItem.deleteMany({
      where: { id: itemId, planId },
    });
    return this.prisma.dailyPlan.findUnique({
      where: { id: planId },
      include: { items: { orderBy: { orderIndex: 'asc' } } },
    });
  }

  async rescheduleMissed(userId: string) {
    // Mark past-due PENDING tasks as MISSED while preserving COMPLETED history
    const now = new Date();
    await this.prisma.studyTask.updateMany({
      where: {
        userId,
        status: StudyTaskStatus.PENDING,
        dueAt: { lt: now },
      },
      data: { status: StudyTaskStatus.MISSED },
    });

    return this.generatePlan(userId, {});
  }
}
