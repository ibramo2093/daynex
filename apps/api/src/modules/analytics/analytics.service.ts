import { Injectable } from '@nestjs/common';
import { StudyTaskStatus, TopicStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(userId: string) {
    const [tasks, sessions, attempts, paths] = await Promise.all([
      this.prisma.studyTask.findMany({
        where: { userId },
        select: { status: true, estimatedMinutes: true },
      }),
      this.prisma.studySession.findMany({
        where: { task: { userId }, endedAt: { not: null } },
        select: { durationSeconds: true, startedAt: true },
        orderBy: { startedAt: 'desc' },
      }),
      this.prisma.quizAttempt.findMany({
        where: { userId },
        select: { score: true, submittedAt: true },
        orderBy: { submittedAt: 'desc' },
      }),
      this.prisma.learningPath.findMany({
        where: { deletedAt: null, workspace: { userId, deletedAt: null } },
        include: {
          stages: {
            include: {
              topics: { select: { status: true } },
            },
          },
        },
      }),
    ]);

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === StudyTaskStatus.COMPLETED).length;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const totalStudyMinutes = Math.round(
      sessions.reduce((acc, s) => acc + s.durationSeconds, 0) / 60,
    );

    const averageQuizScore =
      attempts.length > 0
        ? Math.round(attempts.reduce((acc, a) => acc + a.score, 0) / attempts.length)
        : null;

    // Compute consecutive active days streak
    const activeDays = new Set(
      sessions.map((s) => s.startedAt.toISOString().slice(0, 10)),
    );
    let streakDays = 0;
    const cursor = new Date();
    for (let i = 0; i < 365; i++) {
      const dayStr = cursor.toISOString().slice(0, 10);
      if (activeDays.has(dayStr)) {
        streakDays++;
        cursor.setUTCDate(cursor.getUTCDate() - 1);
      } else if (i === 0) {
        // Allow streak from yesterday if today hasn't been logged yet
        cursor.setUTCDate(cursor.getUTCDate() - 1);
      } else {
        break;
      }
    }

    const pathProgress = paths.map((p) => {
      const topics = p.stages.flatMap((s) => s.topics);
      const done = topics.filter((t) => t.status === TopicStatus.COMPLETED).length;
      const pct = topics.length > 0 ? Math.round((done / topics.length) * 100) : 0;
      return {
        id: p.id,
        title: p.title,
        totalTopics: topics.length,
        completedTopics: done,
        progressPercent: pct,
      };
    });

    return {
      totalStudyMinutes,
      totalTasks,
      completedTasks,
      completionRate,
      quizAttemptsCount: attempts.length,
      averageQuizScore,
      streakDays,
      pathProgress,
    };
  }
}
