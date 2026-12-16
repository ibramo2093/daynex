import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  DailyPlanStatus,
  QuestionType,
  ResourceType,
  StudySessionOutcome,
  StudyTaskStatus,
  WorkspaceType,
} from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { AiOrchestrationService } from '../src/modules/ai/ai-orchestration.service';
import { AnalyticsService } from '../src/modules/analytics/analytics.service';
import { AuthService } from '../src/modules/auth/auth.service';
import { PlannerService } from '../src/modules/planner/planner.service';
import { QuizService } from '../src/modules/quizzes/quiz.service';
import { ResourcesService } from '../src/modules/resources/resources.service';
import { StudySessionsService } from '../src/modules/study-sessions/study-sessions.service';
import { WorkspaceService } from '../src/modules/workspaces/workspace.service';
import type { PrismaService } from '../src/common/prisma/prisma.service';
import type { AuditService } from '../src/modules/audit/audit.service';

describe('End-to-End Learning Workflow (Register -> Workspace -> Resource -> Plan -> Study -> Quiz -> Analytics)', () => {
  it('executes the complete vertical workflow with consistent ownership and grounding', async () => {
    const userId = 'user-e2e-1';
    const wsId = 'ws-e2e-1';
    const resId = 'res-e2e-1';
    const taskId = 'task-e2e-1';
    const planId = 'plan-e2e-1';
    const sessionId = 'sess-e2e-1';
    const quizId = 'quiz-e2e-1';

    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: userId,
          email: 'e2e@daynex.local',
          name: 'E2E Learner',
          timezone: 'UTC',
          createdAt: new Date('2026-12-16T00:00:00Z'),
          preferences: {
            dailyStudyMinutes: 180,
            preferredWindows: [{ dayOfWeek: 3, startTime: '09:00', endTime: '12:00' }],
            trackBalance: { programmingPercent: 50, institutePercent: 50 },
          },
        }),
      },
      userPreference: {
        findUnique: vi.fn().mockResolvedValue({
          userId,
          dailyStudyMinutes: 180,
          preferredWindows: [{ dayOfWeek: 3, startTime: '09:00', endTime: '12:00' }],
          trackBalance: { programmingPercent: 50, institutePercent: 50 },
        }),
      },
      workspace: {
        create: vi.fn().mockResolvedValue({
          id: wsId,
          userId,
          type: WorkspaceType.PROGRAMMING,
          name: 'Systems Engineering',
          deletedAt: null,
        }),
        findUnique: vi.fn().mockResolvedValue({
          id: wsId,
          userId,
          type: WorkspaceType.PROGRAMMING,
          name: 'Systems Engineering',
          deletedAt: null,
        }),
      },
      resource: {
        create: vi.fn().mockResolvedValue({
          id: resId,
          workspaceId: wsId,
          type: ResourceType.PDF,
          title: 'Distributed Systems Notes',
          pageCount: 30,
          extractedText:
            'Raft achieves consensus by electing a leader and replicating log entries across a quorum of nodes.',
          deletedAt: null,
        }),
        findUnique: vi.fn().mockResolvedValue({
          id: resId,
          workspaceId: wsId,
          type: ResourceType.PDF,
          title: 'Distributed Systems Notes',
          pageCount: 30,
          extractedText:
            'Raft achieves consensus by electing a leader and replicating log entries across a quorum of nodes.',
          deletedAt: null,
          workspace: { id: wsId, userId, type: WorkspaceType.PROGRAMMING, deletedAt: null },
        }),
      },
      studyTask: {
        create: vi.fn().mockResolvedValue({
          id: taskId,
          userId,
          resourceId: resId,
          title: 'Day 1: Distributed Systems Notes (pp. 1-15)',
          startPage: 1,
          endPage: 15,
          estimatedMinutes: 45,
          priority: 4,
          isRevision: false,
          status: StudyTaskStatus.PENDING,
        }),
        findMany: vi.fn().mockResolvedValue([
          {
            id: taskId,
            userId,
            title: 'Day 1: Distributed Systems Notes (pp. 1-15)',
            estimatedMinutes: 45,
            priority: 4,
            dueAt: null,
            isRevision: false,
            startPage: 1,
            endPage: 15,
            status: StudyTaskStatus.COMPLETED,
            resource: { pageCount: 30 },
            topic: null,
          },
        ]),
        findUnique: vi.fn().mockResolvedValue({
          id: taskId,
          userId,
          title: 'Day 1: Distributed Systems Notes (pp. 1-15)',
          status: StudyTaskStatus.PENDING,
        }),
        update: vi.fn().mockResolvedValue({ id: taskId, status: StudyTaskStatus.COMPLETED }),
      },
      dailyPlan: {
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
          id: planId,
          ...data,
          items: (data.items as { create: unknown[] }).create,
        })),
        findUnique: vi.fn().mockResolvedValue({ id: planId, userId, status: DailyPlanStatus.PROPOSED }),
        update: vi.fn().mockResolvedValue({ id: planId, userId, status: DailyPlanStatus.CONFIRMED, items: [] }),
      },
      studySession: {
        create: vi.fn().mockResolvedValue({
          id: sessionId,
          taskId,
          startedAt: new Date('2026-12-16T09:00:00Z'),
        }),
        findUnique: vi.fn().mockResolvedValue({
          id: sessionId,
          taskId,
          startedAt: new Date('2026-12-16T09:00:00Z'),
          task: { id: taskId, userId },
        }),
        update: vi.fn().mockResolvedValue({
          id: sessionId,
          taskId,
          durationSeconds: 2700,
          outcome: StudySessionOutcome.COMPLETED,
        }),
        findMany: vi.fn().mockResolvedValue([
          { durationSeconds: 2700, startedAt: new Date() },
        ]),
      },
      quiz: {
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
          id: quizId,
          ...data,
          questions: (data.questions as { create: Array<Record<string, unknown>> }).create.map(
            (q, i) => ({ id: `q-${i}`, ...q }),
          ),
        })),
        findUnique: vi.fn().mockResolvedValue({
          id: quizId,
          title: 'Quiz: Distributed Systems Notes',
          resource: { workspace: { userId } },
          topic: null,
          questions: [
            {
              id: 'q-0',
              type: QuestionType.TRUE_FALSE,
              prompt: 'True or False: Raft achieves consensus by electing a leader.',
              answerJson: 'True',
              explanation: 'Verified against source.',
              sourceEvidence: { pageStart: 1, pageEnd: 15, quote: 'Raft achieves consensus' },
            },
          ],
          attempts: [],
        }),
      },
      quizAttempt: {
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'attempt-1',
          ...data,
        })),
        findMany: vi.fn().mockResolvedValue([{ score: 100, submittedAt: new Date() }]),
      },
      learningPath: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaService;

    const audit = { record: vi.fn() } as unknown as AuditService;
    const config = new ConfigService({
      JWT_SECRET: 'e2e-secret',
      JWT_EXPIRES_IN: '1d',
      AI_PROVIDER: 'mock',
    });

    const authService = new AuthService(prisma, new JwtService({ secret: 'e2e-secret' }), config, audit);
    const workspaceService = new WorkspaceService(prisma, audit);
    const resourcesService = new ResourcesService(prisma, audit);
    const plannerService = new PlannerService(prisma, audit);
    const sessionsService = new StudySessionsService(prisma, audit);
    const aiService = new AiOrchestrationService(config);
    const quizService = new QuizService(prisma, aiService, audit);
    const analyticsService = new AnalyticsService(prisma);

    // 1. Register
    const reg = await authService.register({
      email: 'e2e@daynex.local',
      name: 'E2E Learner',
      password: 'Password123!',
    });
    expect(reg.user.id).toBe(userId);

    // 2. Create Workspace
    const ws = await workspaceService.create(userId, {
      type: WorkspaceType.PROGRAMMING,
      name: 'Systems Engineering',
    });
    expect(ws.id).toBe(wsId);

    // 3. Add Resource & generate daily PDF tasks
    const res = await resourcesService.createResource(userId, {
      workspaceId: wsId,
      type: ResourceType.PDF,
      title: 'Distributed Systems Notes',
      pageCount: 30,
      extractedText:
        'Raft achieves consensus by electing a leader and replicating log entries across a quorum of nodes.',
    });
    expect(res.id).toBe(resId);

    const tasks = await resourcesService.generatePdfStudyTasks(userId, resId, { pagesPerDay: 15 });
    expect(tasks).toHaveLength(2);

    // 4. Generate & Confirm Daily Plan
    const plan = await plannerService.generatePlan(userId, { planDate: '2026-12-16' });
    expect(plan.items.length).toBeGreaterThanOrEqual(1);
    const confirmed = await plannerService.confirmPlan(userId, plan.id);
    expect(confirmed.status).toBe(DailyPlanStatus.CONFIRMED);

    // 5. Start & Complete Study Session
    const session = await sessionsService.startSession(userId, { taskId });
    const completed = await sessionsService.completeSession(userId, session.id, {
      outcome: StudySessionOutcome.COMPLETED,
      durationSeconds: 2700,
    });
    expect(completed.durationSeconds).toBe(2700);

    // 6. Generate Grounded Quiz & Submit Attempt
    const quiz = await quizService.generateQuiz(userId, {
      resourceId: resId,
      startPage: 1,
      endPage: 15,
      count: 2,
    });
    expect(quiz.questions).toHaveLength(2);

    const attempt = await quizService.submitAttempt(userId, quiz.id, {
      answers: { 'q-0': 'True' },
    });
    expect(attempt.score).toBe(100);

    // 7. Verify Analytics Overview
    const overview = await analyticsService.getOverview(userId);
    expect(overview.totalStudyMinutes).toBe(45);
    expect(overview.completedTasks).toBe(1);
    expect(overview.averageQuizScore).toBe(100);
  });
});
