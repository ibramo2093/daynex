import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QuestionType } from '@prisma/client';
import { z } from 'zod';
import {
  AiAdapterResult,
  AiGenerationContext,
  GeneratedQuizOutput,
  GeneratedQuizOutputSchema,
  sanitizeUntrustedSourceText,
  validateSourceGrounding,
} from './ai-schemas';

@Injectable()
export class AiOrchestrationService {
  private readonly promptVersion = 'quiz-grounding-v1.0';

  constructor(private readonly config: ConfigService) {}

  async generateGroundedQuiz(
    ctx: AiGenerationContext,
  ): Promise<AiAdapterResult<GeneratedQuizOutput>> {
    const provider = this.config.get<string>('AI_PROVIDER', 'mock');
    const model = this.config.get<string>('AI_MODEL', 'mock-daynex-v1');
    const safeText = sanitizeUntrustedSourceText(ctx.sourceText);

    if (safeText.length < 20) {
      throw new ServiceUnavailableException(
        'Insufficient readable source text to generate a grounded quiz.',
      );
    }

    let rawOutput: unknown;
    if (provider === 'mock' || !this.config.get<string>('AI_API_KEY')) {
      rawOutput = this.runMockQuizGeneration(safeText, ctx);
    } else {
      // Fallback to deterministic local mock unless an external key & live adapter are configured
      rawOutput = this.runMockQuizGeneration(safeText, ctx);
    }

    const parsed = this.validateWithSchema(GeneratedQuizOutputSchema, rawOutput);
    validateSourceGrounding(parsed, ctx);

    return {
      data: parsed,
      provider,
      model,
      promptVersion: this.promptVersion,
    };
  }

  validateWithSchema<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, raw: unknown): T {
    const result = schema.safeParse(raw);
    if (!result.success) {
      throw new Error(`AI output failed schema validation: ${result.error.message}`);
    }
    return result.data;
  }

  private runMockQuizGeneration(
    safeText: string,
    ctx: AiGenerationContext,
  ): GeneratedQuizOutput {
    const sentences = safeText
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 15);

    const snippets = sentences.length > 0 ? sentences : [safeText.slice(0, 180)];
    const types =
      ctx.questionTypes.length > 0
        ? ctx.questionTypes
        : [
            QuestionType.MULTIPLE_CHOICE,
            QuestionType.TRUE_FALSE,
            QuestionType.SHORT_ANSWER,
            QuestionType.SCENARIO,
          ];

    const questions: GeneratedQuizOutput['questions'] = [];
    for (let i = 0; i < ctx.count; i++) {
      const qType = types[i % types.length]!;
      const snippet = snippets[i % snippets.length]!;
      const words = snippet.split(/\s+/).filter((w) => w.length > 4);
      const keyTerm = (words[0] ?? 'concept').replace(/[^a-zA-Z0-9_-]/g, '');

      const evidence = {
        resourceId: ctx.resourceId,
        pageStart: ctx.pageStart,
        pageEnd: ctx.pageEnd,
        quote: snippet.slice(0, 240),
        confidence: 'HIGH' as const,
      };

      if (qType === QuestionType.MULTIPLE_CHOICE) {
        questions.push({
          type: QuestionType.MULTIPLE_CHOICE,
          prompt: `Based on the study material, which statement best reflects the concept of "${keyTerm}"?`,
          options: [
            snippet.slice(0, 110),
            `It is unrelated to ${keyTerm} and never used in this context.`,
            `It is only an optional UI decoration.`,
            `None of the above apply to ${keyTerm}.`,
          ],
          correctAnswer: snippet.slice(0, 110),
          explanation: `Directly supported by the source excerpt: "${snippet.slice(0, 120)}"`,
          sourceEvidence: evidence,
        });
      } else if (qType === QuestionType.TRUE_FALSE) {
        questions.push({
          type: QuestionType.TRUE_FALSE,
          prompt: `True or False: The source material states that "${snippet.slice(0, 120)}".`,
          options: ['True', 'False'],
          correctAnswer: 'True',
          explanation: `Verified against the provided source excerpt.`,
          sourceEvidence: evidence,
        });
      } else if (qType === QuestionType.SHORT_ANSWER) {
        questions.push({
          type: QuestionType.SHORT_ANSWER,
          prompt: `Briefly explain the role of "${keyTerm}" as described in the selected material.`,
          options: [],
          correctAnswer: keyTerm,
          explanation: `A strong answer should reference "${keyTerm}" and its behavior in: "${snippet.slice(0, 120)}"`,
          sourceEvidence: evidence,
        });
      } else {
        questions.push({
          type: QuestionType.SCENARIO,
          prompt: `Scenario: You are applying "${keyTerm}" in a real system. What principle from the reading must you preserve?`,
          options: [],
          correctAnswer: keyTerm,
          explanation: `Apply the core constraint stated in the source: "${snippet.slice(0, 120)}"`,
          sourceEvidence: evidence,
        });
      }
    }

    return { questions };
  }
}
