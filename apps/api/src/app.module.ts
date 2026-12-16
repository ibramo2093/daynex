import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CorrelationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { PrismaModule } from './common/prisma/prisma.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { AiOrchestrationModule } from './modules/ai/ai-orchestration.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { DiscoveryModule } from './modules/discovery/discovery.module';
import { DriveModule } from './modules/drive/drive.module';
import { HealthModule } from './modules/health/health.module';
import { LearningPathsModule } from './modules/learning-paths/learning-paths.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PlannerModule } from './modules/planner/planner.module';
import { QuizModule } from './modules/quizzes/quiz.module';
import { ResourcesModule } from './modules/resources/resources.module';
import { StudySessionsModule } from './modules/study-sessions/study-sessions.module';
import { UsersModule } from './modules/users/users.module';
import { WorkspaceModule } from './modules/workspaces/workspace.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 120,
      },
    ]),
    PrismaModule,
    AuditModule,
    AiOrchestrationModule,
    AnalyticsModule,
    HealthModule,
    AuthModule,
    DiscoveryModule,
    DriveModule,
    UsersModule,
    WorkspaceModule,
    LearningPathsModule,
    NotificationsModule,
    PlannerModule,
    QuizModule,
    ResourcesModule,
    StudySessionsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}
