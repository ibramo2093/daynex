import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, QuestionType, QuizStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AiOrchestrationService } from '../ai/ai-orchestration.service';
import { AuditService } from '../audit/audit.service';
import { validateInclusivePageRange } from '../study-sessions/study-sessions.service';
import { GenerateQuizDto, SubmitQuizAttemptDto } from './dto/quiz.dto';

@Injectable()
export class QuizService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiOrchestrationService,
    private readonly audit: AuditService,
  ) {}

  async listForUser(userId: string) {
    return this.prisma.quiz.findMany({
      where: {
        OR: [
          { resource: { workspace: { userId } } },
          { topic: { stage: { path: { workspace: { userId } } } } },
        ],
      },
      include: {
        topic: { select: { id: true, title: true } },
        resource: { select: { id: true, title: true, type: true } },
        _count: { select: { questions: true, attempts: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOwnedQuiz(userId: string, quizId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        topic: { include: { stage: { include: { path: { include: { workspace: true } } } } } },
        resource: { include: { workspace: true } },
        questions: { orderBy: { orderIndex: 'asc' } },
        attempts: {
          where: { userId },
          orderBy: { submittedAt: 'desc' },
          take: 5,
        },
      },
    });
    if (!quiz) throw new NotFoundException('Quiz not found');

    const ownerId =
      quiz.resource?.workspace.userId ??
      quiz.topic?.stage.path.workspace.userId;

    if (ownerId !== userId) {
      throw new ForbiddenException('You do not own this quiz');
    }
    return quiz;
  }

  async generateQuiz(userId: string, dto: GenerateQuizDto) {
    if (!dto.resourceId && !dto.topicId) {
      throw new BadRequestException('Provide either resourceId or topicId to generate a quiz');
    }

    let sourceText = '';
    let title = 'Generated Quiz';
    let maxPageCount: number | undefined;

    if (dto.resourceId) {
      const resource = await this.prisma.resource.findUnique({
        where: { id: dto.resourceId },
        include: { workspace: true },
      });
      if (!resource || resource.deletedAt) {
        throw new NotFoundException('Resource not found');
      }
      if (resource.workspace.userId !== userId) {
        throw new ForbiddenException('You do not own this resource');
      }
      validateInclusivePageRange(dto.startPage, dto.endPage, resource.pageCount);
      maxPageCount = resource.pageCount ?? undefined;
      sourceText = resource.extractedText ?? '';
      title = `Quiz: ${resource.title}`;
    }

    if (dto.topicId) {
      const topic = await this.prisma.topic.findUnique({
        where: { id: dto.topicId },
        include: { stage: { include: { path: { include: { workspace: true } } } } },
      });
      if (!topic) throw new NotFoundException('Topic not found');
      if (topic.stage.path.workspace.userId !== userId) {
        throw new ForbiddenException('You do not own this topic');
      }
      if (!sourceText) {
        sourceText = topic.description || `Topic: ${topic.title} (${topic.stage.title})`;
        title = `Quiz: ${topic.title}`;
      }
    }

    if (sourceText.trim().length < 20) {
      throw new BadRequestException(
        'Selected source has insufficient readable text for grounded quiz generation.',
      );
    }

    const aiResult = await this.ai.generateGroundedQuiz({
      sourceText,
      resourceId: dto.resourceId,
      pageStart: dto.startPage,
      pageEnd: dto.endPage,
      maxPageCount,
      difficulty: dto.difficulty ?? 'medium',
      count: dto.count ?? 4,
      questionTypes: dto.questionTypes ?? [
        QuestionType.MULTIPLE_CHOICE,
        QuestionType.TRUE_FALSE,
        QuestionType.SHORT_ANSWER,
        QuestionType.SCENARIO,
      ],
    });

    const sourceRange =
      dto.startPage && dto.endPage ? `pp. ${dto.startPage}-${dto.endPage}` : null;

    const quiz = await this.prisma.quiz.create({
      data: {
        topicId: dto.topicId ?? null,
        resourceId: dto.resourceId ?? null,
        title,
        sourceRange,
        difficulty: dto.difficulty ?? 'medium',
        status: QuizStatus.READY,
        generationVersion: aiResult.promptVersion,
        modelProvider: `${aiResult.provider}:${aiResult.model}`,
        questions: {
          create: aiResult.data.questions.map((q, idx) => ({
            type: q.type,
            prompt: q.prompt,
            optionsJson: q.options as unknown as Prisma.InputJsonValue,
            answerJson: q.correctAnswer as unknown as Prisma.InputJsonValue,
            explanation: q.explanation,
            sourceEvidence: q.sourceEvidence as unknown as Prisma.InputJsonValue,
            orderIndex: idx,
          })),
        },
      },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'QUIZ_GENERATED',
      targetType: 'Quiz',
      targetId: quiz.id,
      metadata: {
        questionCount: quiz.questions.length,
        sourceRange,
        modelProvider: quiz.modelProvider,
      },
    });

    return quiz;
  }

  async submitAttempt(userId: string, quizId: string, dto: SubmitQuizAttemptDto) {
    const quiz = await this.getOwnedQuiz(userId, quizId);
    if (quiz.questions.length === 0) {
      throw new BadRequestException('Quiz has no questions');
    }

    let earnedPoints = 0;
    const feedback: Record<string, unknown> = {};
    const missedQuestions: string[] = [];

    for (const q of quiz.questions) {
      const userAns = (dto.answers[q.id] ?? '').trim();
      const expected = String(q.answerJson).trim();

      if (q.type === QuestionType.MULTIPLE_CHOICE || q.type === QuestionType.TRUE_FALSE) {
        const isCorrect = userAns.toLowerCase() === expected.toLowerCase();
        if (isCorrect) earnedPoints += 1;
        else missedQuestions.push(q.prompt);

        feedback[q.id] = {
          isCorrect,
          expectedAnswer: expected,
          explanation: q.explanation,
          sourceEvidence: q.sourceEvidence,
          evaluationMode: 'OBJECTIVE_EXACT',
        };
      } else {
        // Rubric-based free-text evaluation with transparent uncertainty
        const keywordMatched =
          expected.length > 0 &&
          userAns.toLowerCase().includes(expected.toLowerCase());
        const partialScore = keywordMatched ? 1 : userAns.length >= 20 ? 0.5 : 0;
        earnedPoints += partialScore;
        if (partialScore < 1) missedQuestions.push(q.prompt);

        feedback[q.id] = {
          isCorrect: partialScore === 1,
          scoreAwarded: partialScore,
          expectedConcept: expected,
          explanation: q.explanation,
          sourceEvidence: q.sourceEvidence,
          evaluationMode: 'RUBRIC_WITH_UNCERTAINTY',
          uncertaintyNote:
            'Free-text responses are evaluated against key concepts; review the explanation for full accuracy.',
        };
      }
    }

    const score = Math.round((earnedPoints / quiz.questions.length) * 100);
    const weakTopics =
      score < 70 && quiz.topic
        ? [{ topicId: quiz.topic.id, title: quiz.topic.title, score }]
        : missedQuestions.length > 0
          ? [{ topicId: quiz.topicId, title: quiz.title, score, missedCount: missedQuestions.length }]
          : [];

    const attempt = await this.prisma.quizAttempt.create({
      data: {
        quizId,
        userId,
        answersJson: dto.answers as unknown as Prisma.InputJsonValue,
        feedbackJson: feedback as unknown as Prisma.InputJsonValue,
        weakTopics: weakTopics as unknown as Prisma.InputJsonValue,
        score,
        submittedAt: new Date(),
      },
    });

    await this.audit.record({
      userId,
      actor: userId,
      action: 'QUIZ_ATTEMPT_SUBMITTED',
      targetType: 'QuizAttempt',
      targetId: attempt.id,
      metadata: { quizId, score },
    });

    return attempt;
  }

  async getWeakTopics(userId: string) {
    const attempts = await this.prisma.quizAttempt.findMany({
      where: { userId, score: { lt: 75 } },
      include: {
        quiz: { select: { id: true, title: true, topicId: true, resourceId: true, sourceRange: true } },
      },
      orderBy: { submittedAt: 'desc' },
      take: 20,
    });
    return attempts;
  }
}
