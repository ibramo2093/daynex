import { z } from 'zod';
import { QuestionType } from '@prisma/client';

export const SourceEvidenceSchema = z.object({
  resourceId: z.string().optional(),
  pageStart: z.number().int().min(1).optional(),
  pageEnd: z.number().int().min(1).optional(),
  quote: z.string().min(5).max(500),
  confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']),
});

export const GeneratedQuestionSchema = z.object({
  type: z.nativeEnum(QuestionType),
  prompt: z.string().min(8).max(1000),
  options: z.array(z.string()).default([]),
  correctAnswer: z.string().min(1),
  explanation: z.string().min(5).max(1500),
  sourceEvidence: SourceEvidenceSchema,
});

export const GeneratedQuizOutputSchema = z.object({
  questions: z.array(GeneratedQuestionSchema).min(1).max(20),
});

export type GeneratedQuizOutput = z.infer<typeof GeneratedQuizOutputSchema>;

export interface AiGenerationContext {
  sourceText: string;
  resourceId?: string;
  pageStart?: number;
  pageEnd?: number;
  maxPageCount?: number;
  difficulty: string;
  count: number;
  questionTypes: QuestionType[];
}

export interface AiAdapterResult<T> {
  data: T;
  provider: string;
  model: string;
  promptVersion: string;
}

export function sanitizeUntrustedSourceText(raw: string): string {
  // Neutralize common prompt-injection directives embedded in external documents
  return raw
    .replace(/ignore\s+(all\s+)?previous\s+instructions/gi, '[FILTERED_DIRECTIVE]')
    .replace(/system\s*:\s*/gi, '[FILTERED_ROLE]')
    .replace(/<\/?(system|assistant|user)>/gi, '')
    .trim();
}

export function validateSourceGrounding(
  output: GeneratedQuizOutput,
  ctx: AiGenerationContext,
): void {
  for (const q of output.questions) {
    if (!q.sourceEvidence.quote || q.sourceEvidence.quote.trim().length < 5) {
      throw new Error('AI output rejected: missing sourceEvidence quote');
    }
    if (ctx.pageStart !== undefined && ctx.pageEnd !== undefined) {
      const evStart = q.sourceEvidence.pageStart;
      const evEnd = q.sourceEvidence.pageEnd;
      if (evStart !== undefined && (evStart < ctx.pageStart || evStart > ctx.pageEnd)) {
        throw new Error(
          `AI output rejected: fabricated pageStart ${evStart} outside [${ctx.pageStart}, ${ctx.pageEnd}]`,
        );
      }
      if (evEnd !== undefined && (evEnd < ctx.pageStart || evEnd > ctx.pageEnd)) {
        throw new Error(
          `AI output rejected: fabricated pageEnd ${evEnd} outside [${ctx.pageStart}, ${ctx.pageEnd}]`,
        );
      }
    }
    if (ctx.maxPageCount !== undefined && q.sourceEvidence.pageEnd !== undefined) {
      if (q.sourceEvidence.pageEnd > ctx.maxPageCount) {
        throw new Error(
          `AI output rejected: pageEnd ${q.sourceEvidence.pageEnd} exceeds pageCount ${ctx.maxPageCount}`,
        );
      }
    }
  }
}
