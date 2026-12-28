import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';

export const aiEvaluationOutputSchema = z.object({
  score: z.number().min(0),
  confidence: z.number().min(0).max(1),
  rationale: z.string().min(1),
  evidence: z.array(z.string()),
  needsHumanReview: z.boolean(),
});

export type AiEvaluationOutput = z.infer<typeof aiEvaluationOutputSchema>;

@Injectable()
export class AiAnswerEvaluator {
  constructor(private readonly configService: ConfigService) {}

  async evaluateShortAnswer(
    questionPrompt: string,
    expectedAnswer: string,
    candidateText: string,
    maxMarks: number,
  ): Promise<AiEvaluationOutput & { provider: string; isAiGenerated: true }> {
    const provider = (this.configService.get<string>('AI_PROVIDER') ?? 'mock').toLowerCase();

    // Deterministic mock adapter for development and automated tests (no paid API required).
    const trimmedCandidate = candidateText.trim();
    const expectedTerms = expectedAnswer
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length > 2);
    const candidateLower = trimmedCandidate.toLowerCase();

    const matchedTerms = expectedTerms.filter((term) => candidateLower.includes(term));
    const ratio =
      expectedTerms.length > 0 ? matchedTerms.length / expectedTerms.length : 0;

    const rawScore = Number((ratio * maxMarks).toFixed(2));
    const confidence = trimmedCandidate.length === 0 ? 1 : Number((0.4 + ratio * 0.4).toFixed(2));
    // Non-empty short answers scored by the rubric-overlap assistant ALWAYS require human review.
    const needsHumanReview = trimmedCandidate.length > 0;

    const validated = aiEvaluationOutputSchema.parse({
      score: Math.min(maxMarks, Math.max(0, rawScore)),
      confidence,
      rationale:
        trimmedCandidate.length === 0
          ? 'No response submitted for rubric evaluation.'
          : `[AI-RUBRIC-ASSIST/${provider}] Keyword overlap matched ${matchedTerms.length}/${expectedTerms.length} reference concept(s) for prompt "${questionPrompt.slice(0, 60)}". Requires human review before final hiring decision.`,
      evidence: matchedTerms.length > 0 ? matchedTerms.slice(0, 5) : [],
      needsHumanReview,
    });

    return {
      ...validated,
      provider,
      isAiGenerated: true,
    };
  }
}
