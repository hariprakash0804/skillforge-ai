import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EvaluationStatus } from '@prisma/client';

export interface CodingTestCaseInput {
  input: string;
  expectedOutput: string;
  isHidden: boolean;
}

export interface CodingEvaluationResult {
  status: EvaluationStatus;
  obtainedMarks: number;
  maximumMarks: number;
  feedback: string;
  needsHumanReview: boolean;
  executionDetails: {
    provider: string;
    configured: boolean;
    language: string;
    passedCount: number;
    totalCount: number;
    visiblePassedCount: number;
    visibleTotalCount: number;
    statusReason?: string;
  };
}

const JUDGE0_LANGUAGE_IDS: Record<string, number> = {
  javascript: 63,
  typescript: 74,
  python: 71,
  java: 62,
  c: 50,
  cpp: 54,
};

/**
 * Isolated coding evaluation adapter targeting Judge0 Community Edition.
 * Never executes arbitrary candidate code inside the NestJS API process.
 * Returns status BLOCKED when JUDGE0_API_URL is not configured.
 */
@Injectable()
export class CodingEvaluationService {
  private readonly logger = new Logger(CodingEvaluationService.name);

  constructor(private readonly configService: ConfigService) {}

  async evaluate(
    sourceCode: string,
    language: string,
    testCases: CodingTestCaseInput[],
    maxMarks: number,
    timeLimitMs = 2000,
    memoryLimitMb = 256,
  ): Promise<CodingEvaluationResult> {
    const normalizedLang = language.trim().toLowerCase();
    const visibleTotal = testCases.filter((tc) => !tc.isHidden).length;
    const judge0Url = this.configService.get<string>('JUDGE0_API_URL')?.trim();

    if (!judge0Url) {
      return {
        status: EvaluationStatus.BLOCKED,
        obtainedMarks: 0,
        maximumMarks: maxMarks,
        feedback:
          'Automated code execution is blocked because no isolated execution provider (JUDGE0_API_URL) is configured.',
        needsHumanReview: true,
        executionDetails: {
          provider: 'judge0',
          configured: false,
          language: normalizedLang,
          passedCount: 0,
          totalCount: testCases.length,
          visiblePassedCount: 0,
          visibleTotalCount: visibleTotal,
          statusReason: 'EXECUTION_PROVIDER_NOT_CONFIGURED',
        },
      };
    }

    const languageId = JUDGE0_LANGUAGE_IDS[normalizedLang];
    if (!languageId) {
      return {
        status: EvaluationStatus.FAILED,
        obtainedMarks: 0,
        maximumMarks: maxMarks,
        feedback: `Unsupported programming language: ${normalizedLang}`,
        needsHumanReview: true,
        executionDetails: {
          provider: 'judge0',
          configured: true,
          language: normalizedLang,
          passedCount: 0,
          totalCount: testCases.length,
          visiblePassedCount: 0,
          visibleTotalCount: visibleTotal,
          statusReason: 'UNSUPPORTED_LANGUAGE',
        },
      };
    }

    if (!sourceCode.trim()) {
      return {
        status: EvaluationStatus.COMPLETED,
        obtainedMarks: 0,
        maximumMarks: maxMarks,
        feedback: 'No source code submitted.',
        needsHumanReview: false,
        executionDetails: {
          provider: 'judge0',
          configured: true,
          language: normalizedLang,
          passedCount: 0,
          totalCount: testCases.length,
          visiblePassedCount: 0,
          visibleTotalCount: visibleTotal,
        },
      };
    }

    let passedCount = 0;
    let visiblePassedCount = 0;
    const apiKey = this.configService.get<string>('JUDGE0_API_KEY')?.trim();

    try {
      for (const tc of testCases) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), Math.min(timeLimitMs + 5000, 15000));
        try {
          const response = await fetch(
            `${judge0Url.replace(/\/+$/, '')}/submissions?base64_encoded=false&wait=true`,
            {
              method: 'POST',
              signal: controller.signal,
              headers: {
                'Content-Type': 'application/json',
                ...(apiKey ? { 'X-RapidAPI-Key': apiKey } : {}),
              },
              body: JSON.stringify({
                source_code: sourceCode,
                language_id: languageId,
                stdin: tc.input,
                expected_output: tc.expectedOutput,
                cpu_time_limit: Math.max(0.5, timeLimitMs / 1000),
                memory_limit: Math.min(memoryLimitMb * 1024, 512 * 1024),
              }),
            },
          );

          if (!response.ok) {
            throw new Error(`Judge0 returned HTTP ${response.status}`);
          }

          const body = (await response.json()) as { status?: { id?: number } };
          // Judge0 status id 3 === Accepted
          if (body.status?.id === 3) {
            passedCount += 1;
            if (!tc.isHidden) visiblePassedCount += 1;
          }
        } finally {
          clearTimeout(timeout);
        }
      }

      const obtainedMarks =
        testCases.length > 0
          ? Number(((passedCount / testCases.length) * maxMarks).toFixed(2))
          : 0;

      return {
        status: EvaluationStatus.COMPLETED,
        obtainedMarks,
        maximumMarks: maxMarks,
        feedback: `Passed ${passedCount} of ${testCases.length} test cases.`,
        needsHumanReview: false,
        executionDetails: {
          provider: 'judge0',
          configured: true,
          language: normalizedLang,
          passedCount,
          totalCount: testCases.length,
          visiblePassedCount,
          visibleTotalCount: visibleTotal,
        },
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Execution provider error';
      this.logger.error(`Judge0 evaluation failed: ${msg}`);
      return {
        status: EvaluationStatus.FAILED,
        obtainedMarks: 0,
        maximumMarks: maxMarks,
        feedback: 'Code execution provider encountered an error. Flagged for retry or manual review.',
        needsHumanReview: true,
        executionDetails: {
          provider: 'judge0',
          configured: true,
          language: normalizedLang,
          passedCount,
          totalCount: testCases.length,
          visiblePassedCount,
          visibleTotalCount: visibleTotal,
          statusReason: 'PROVIDER_ERROR',
        },
      };
    }
  }
}
