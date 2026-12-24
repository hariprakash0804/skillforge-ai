import { Injectable } from '@nestjs/common';
import type {
  AiGenerationRequest,
  AiGenerationResult,
  AiProvider,
} from '../ai-provider.interface';

@Injectable()
export class MockAiProvider implements AiProvider {
  readonly name = 'mock';
  readonly model = 'skillforge-mock-v1';

  async generate(request: AiGenerationRequest): Promise<AiGenerationResult> {
    const promptTokens = Math.ceil((request.systemPrompt.length + request.userPrompt.length) / 4);
    let text: string;

    if (request.jsonMode) {
      if (request.systemPrompt.includes('FEATURE:QUESTION_GENERATOR')) {
        const countMatch = /"count"\s*:\s*(\d+)/.exec(request.userPrompt);
        const count = Math.min(20, Math.max(1, countMatch ? Number(countMatch[1]) : 1));
        const topicMatch = /"topic"\s*:\s*"([^"]+)"/.exec(request.userPrompt);
        const topic = topicMatch?.[1] ?? 'General';
        const diffMatch = /"difficulty"\s*:\s*"([^"]+)"/.exec(request.userPrompt);
        const difficulty = diffMatch?.[1] ?? 'MEDIUM';

        const questions = Array.from({ length: count }, (_, i) => ({
          title: `${topic} (${difficulty}) Draft #${i + 1}`,
          description: `Explain a key concept or trade-off in ${topic}.`,
          type: 'MCQ_SINGLE',
          difficulty,
          category: topic,
          tags: [topic.toLowerCase(), 'ai-draft'],
          marks: 2,
          estimatedTimeMinutes: 3,
          explanation: 'Generated deterministically by MockAiProvider for development and tests.',
          options: [
            { text: `${topic} primary best practice`, order: 0 },
            { text: 'Distractor option B', order: 1 },
            { text: 'Distractor option C', order: 2 },
            { text: 'Distractor option D', order: 3 },
          ],
          answerKey: { correctOptionOrder: 0 },
        }));

        text = JSON.stringify({ questions });
      } else if (request.systemPrompt.includes('FEATURE:ASSESSMENT_GENERATOR')) {
        const titleMatch = /"title"\s*:\s*"([^"]+)"/.exec(request.userPrompt);
        const title = titleMatch?.[1] ?? 'Draft Assessment';
        const durMatch = /"durationMinutes"\s*:\s*(\d+)/.exec(request.userPrompt);
        const durationMinutes = durMatch ? Number(durMatch[1]) : 60;
        const marksMatch = /"totalMarks"\s*:\s*(\d+(?:\.\d+)?)/.exec(request.userPrompt);
        const totalMarks = marksMatch ? Number(marksMatch[1]) : 100;

        text = JSON.stringify({
          title,
          description: `Draft assessment blueprint for ${title}.`,
          durationMinutes,
          totalMarks,
          passingMarks: Math.round(totalMarks * 0.6),
          sections: [
            {
              title: 'Core Fundamentals',
              description: 'Evaluate foundational technical concepts.',
              order: 0,
              suggestedQuestionCount: 5,
            },
          ],
        });
      } else if (request.systemPrompt.includes('FEATURE:PERFORMANCE_ANALYZER')) {
        text = JSON.stringify({
          strengths: ['Completed evaluation dataset is available for structured review.'],
          weaknesses: ['Review per-question pass rates for potential high-friction topics.'],
          recommendations: [
            'Combine automated scores with human recruiter review.',
            'Track topic-level score variance across cohorts.',
          ],
          confidence: 0.7,
        });
      } else {
        text = JSON.stringify({ summary: 'Mock AI JSON response.' });
      }
    } else {
      text =
        'Thank you for your response. Can you explain the trade-offs, edge cases, and time/space complexity of your approach?';
    }

    const completionTokens = Math.ceil(text.length / 4);
    return {
      text,
      provider: this.name,
      model: this.model,
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
      estimatedCostUsd: 0,
    };
  }
}
