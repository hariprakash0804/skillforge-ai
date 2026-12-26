import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EvaluationStatus } from '@prisma/client';

export interface CodingTestCaseInput {
  input: string;
  expectedOutput: string;
  isHidden: boolean;
}

export interface CodingStatusCounts {
  accepted: number;
  wrongAnswer: number;
  timeLimitExceeded: number;
  compileError: number;
  runtimeError: number;
  other: number;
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
    statusCounts?: CodingStatusCounts;
    visibleErrorSummary?: string;
  };
}

interface Judge0SubmissionResponse {
  token?: string;
  status_id?: number;
  status?: { id?: number; description?: string };
  compile_output?: string | null;
  stderr?: string | null;
  time?: string | null;
  memory?: number | null;
}

const JUDGE0_LANGUAGE_IDS: Record<string, number> = {
  javascript: 63,
  typescript: 74,
  python: 71,
  java: 62,
  c: 50,
  cpp: 54,
};

const MAX_SOURCE_CODE_BYTES = 100 * 1024; // 100 KB hard ceiling
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;
const DEFAULT_POLL_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_RETRIES = 2;
const INITIAL_POLL_DELAY_MS = 250;
const MAX_POLL_DELAY_MS = 2_000;
const LANGUAGE_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_ERROR_SUMMARY_LENGTH = 400;

/**
 * Isolated coding evaluation adapter targeting Judge0 Community Edition.
 * Security invariants:
 * - Never executes arbitrary candidate code inside the NestJS API process.
 * - Returns status BLOCKED when JUDGE0_API_URL is not configured.
 * - Submits asynchronously (wait=false) with bounded token polling to avoid proxy timeouts.
 * - Enforces enable_network=false, CPU, wall-time, memory, and process limits on every run.
 * - Never leaks Judge0 auth tokens, hidden test inputs, expected outputs, or hidden stderr.
 */
@Injectable()
export class CodingEvaluationService {
  private readonly logger = new Logger(CodingEvaluationService.name);
  private cachedLanguages: { ids: Set<number>; expiresAt: number } | null = null;

  constructor(private readonly configService: ConfigService) {}

  async checkAvailability(): Promise<{ configured: boolean; reachable: boolean; languages: number[] }> {
    const judge0Url = this.getBaseUrl();
    if (!judge0Url) {
      return { configured: false, reachable: false, languages: [] };
    }
    try {
      const ids = await this.getAvailableLanguageIds(judge0Url);
      return { configured: true, reachable: true, languages: Array.from(ids).sort((a, b) => a - b) };
    } catch {
      return { configured: true, reachable: false, languages: [] };
    }
  }

  clearLanguageCache(): void {
    this.cachedLanguages = null;
  }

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
    const judge0Url = this.getBaseUrl();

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

    if (Buffer.byteLength(sourceCode, 'utf8') > MAX_SOURCE_CODE_BYTES) {
      return {
        status: EvaluationStatus.FAILED,
        obtainedMarks: 0,
        maximumMarks: maxMarks,
        feedback: 'Submitted source code exceeds the maximum allowed size (100 KB).',
        needsHumanReview: true,
        executionDetails: {
          provider: 'judge0',
          configured: true,
          language: normalizedLang,
          passedCount: 0,
          totalCount: testCases.length,
          visiblePassedCount: 0,
          visibleTotalCount: visibleTotal,
          statusReason: 'SOURCE_TOO_LARGE',
        },
      };
    }

    if (testCases.length === 0) {
      return {
        status: EvaluationStatus.NEEDS_REVIEW,
        obtainedMarks: 0,
        maximumMarks: maxMarks,
        feedback: 'No test cases configured for this coding question.',
        needsHumanReview: true,
        executionDetails: {
          provider: 'judge0',
          configured: true,
          language: normalizedLang,
          passedCount: 0,
          totalCount: 0,
          visiblePassedCount: 0,
          visibleTotalCount: 0,
          statusReason: 'NO_TEST_CASES',
        },
      };
    }

    const statusCounts: CodingStatusCounts = {
      accepted: 0,
      wrongAnswer: 0,
      timeLimitExceeded: 0,
      compileError: 0,
      runtimeError: 0,
      other: 0,
    };

    let passedCount = 0;
    let visiblePassedCount = 0;
    let visibleErrorSummary: string | undefined;

    try {
      // Confirm the Judge0 deployment advertises the requested language before executing
      const availableLanguages = await this.getAvailableLanguageIds(judge0Url);
      if (availableLanguages.size > 0 && !availableLanguages.has(languageId)) {
        return {
          status: EvaluationStatus.FAILED,
          obtainedMarks: 0,
          maximumMarks: maxMarks,
          feedback: `Programming language "${normalizedLang}" is not available on the configured execution sandbox.`,
          needsHumanReview: true,
          executionDetails: {
            provider: 'judge0',
            configured: true,
            language: normalizedLang,
            passedCount: 0,
            totalCount: testCases.length,
            visiblePassedCount: 0,
            visibleTotalCount: visibleTotal,
            statusReason: 'UNSUPPORTED_LANGUAGE_ON_PROVIDER',
          },
        };
      }

      const cpuTimeLimit = Math.min(Math.max(0.5, timeLimitMs / 1000), 10);
      const wallTimeLimit = Math.min(cpuTimeLimit + 3, 15);
      const memoryLimitKb = Math.min(Math.max(32, memoryLimitMb) * 1024, 512 * 1024);

      for (let i = 0; i < testCases.length; i += 1) {
        const tc = testCases[i];
        const token = await this.submitCode(judge0Url, {
          source_code: sourceCode,
          language_id: languageId,
          stdin: tc.input,
          expected_output: tc.expectedOutput,
          cpu_time_limit: cpuTimeLimit,
          wall_time_limit: wallTimeLimit,
          memory_limit: memoryLimitKb,
          max_processes_and_or_threads: 64,
          enable_network: false,
        });

        const result = await this.pollSubmission(judge0Url, token);
        const statusId = result.status?.id ?? result.status_id ?? 0;

        if (statusId === 3) {
          passedCount += 1;
          statusCounts.accepted += 1;
          if (!tc.isHidden) visiblePassedCount += 1;
        } else if (statusId === 4) {
          statusCounts.wrongAnswer += 1;
        } else if (statusId === 5) {
          statusCounts.timeLimitExceeded += 1;
        } else if (statusId === 6) {
          statusCounts.compileError += 1;
          if (!tc.isHidden && !visibleErrorSummary) {
            visibleErrorSummary = this.sanitizeDiagnostic(result.compile_output);
          }
          // Compilation error applies uniformly to all remaining test cases; exit early
          const remaining = testCases.length - i - 1;
          statusCounts.compileError += remaining;
          break;
        } else if (statusId >= 7 && statusId <= 12) {
          statusCounts.runtimeError += 1;
          if (!tc.isHidden && !visibleErrorSummary) {
            visibleErrorSummary = this.sanitizeDiagnostic(result.stderr);
          }
        } else {
          statusCounts.other += 1;
        }
      }

      const obtainedMarks = Number(((passedCount / testCases.length) * maxMarks).toFixed(2));
      const feedback =
        statusCounts.compileError > 0
          ? 'Compilation failed. Please review compiler diagnostics and resubmit.'
          : `Passed ${passedCount} of ${testCases.length} test cases.`;

      return {
        status: EvaluationStatus.COMPLETED,
        obtainedMarks,
        maximumMarks: maxMarks,
        feedback,
        needsHumanReview: false,
        executionDetails: {
          provider: 'judge0',
          configured: true,
          language: normalizedLang,
          passedCount,
          totalCount: testCases.length,
          visiblePassedCount,
          visibleTotalCount: visibleTotal,
          statusCounts,
          ...(visibleErrorSummary ? { visibleErrorSummary } : {}),
        },
      };
    } catch (error) {
      const reason =
        error instanceof Error && error.message === 'POLL_TIMEOUT'
          ? 'POLL_TIMEOUT'
          : error instanceof Error && error.message === 'INVALID_PROVIDER_RESPONSE'
            ? 'INVALID_PROVIDER_RESPONSE'
            : 'PROVIDER_ERROR';

      const msg = error instanceof Error ? error.message : 'Execution provider error';
      // Never log source code, test cases, or credentials
      this.logger.error(`Judge0 evaluation failed (${reason}): ${msg}`);

      return {
        status: EvaluationStatus.FAILED,
        obtainedMarks: 0,
        maximumMarks: maxMarks,
        feedback:
          'Code execution provider encountered an error. Flagged for retry or manual review.',
        needsHumanReview: true,
        executionDetails: {
          provider: 'judge0',
          configured: true,
          language: normalizedLang,
          passedCount: 0,
          totalCount: testCases.length,
          visiblePassedCount: 0,
          visibleTotalCount: visibleTotal,
          statusReason: reason,
        },
      };
    }
  }

  private getBaseUrl(): string | undefined {
    const raw = this.configService.get<string>('JUDGE0_API_URL')?.trim();
    return raw ? raw.replace(/\/+$/, '') : undefined;
  }

  private buildHeaders(): Record<string, string> {
    const authToken = this.configService.get<string>('JUDGE0_AUTH_TOKEN')?.trim();
    const rapidApiKey = this.configService.get<string>('JUDGE0_API_KEY')?.trim();
    return {
      'Content-Type': 'application/json',
      ...(authToken ? { 'X-Auth-Token': authToken } : {}),
      ...(rapidApiKey ? { 'X-RapidAPI-Key': rapidApiKey } : {}),
    };
  }

  private getRequestTimeoutMs(): number {
    const raw = Number(this.configService.get<string>('JUDGE0_TIMEOUT_MS'));
    return Number.isFinite(raw) && raw >= 1000 && raw <= 30_000 ? raw : DEFAULT_REQUEST_TIMEOUT_MS;
  }

  private getPollTimeoutMs(): number {
    const raw = Number(this.configService.get<string>('JUDGE0_POLL_TIMEOUT_MS'));
    return Number.isFinite(raw) && raw >= 1000 && raw <= 60_000 ? raw : DEFAULT_POLL_TIMEOUT_MS;
  }

  private getMaxRetries(): number {
    const raw = Number(this.configService.get<string>('JUDGE0_MAX_RETRIES'));
    return Number.isFinite(raw) && raw >= 0 && raw <= 5 ? Math.floor(raw) : DEFAULT_MAX_RETRIES;
  }

  private async getAvailableLanguageIds(baseUrl: string): Promise<Set<number>> {
    const now = Date.now();
    if (this.cachedLanguages && this.cachedLanguages.expiresAt > now) {
      return this.cachedLanguages.ids;
    }

    const res = await this.fetchWithRetry(`${baseUrl}/languages`, {
      method: 'GET',
      headers: this.buildHeaders(),
    });
    const list = (await res.json()) as unknown;
    if (!Array.isArray(list)) {
      throw new Error('INVALID_PROVIDER_RESPONSE');
    }

    const ids = new Set<number>();
    for (const item of list) {
      if (item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'number') {
        ids.add((item as { id: number }).id);
      }
    }
    this.cachedLanguages = { ids, expiresAt: now + LANGUAGE_CACHE_TTL_MS };
    return ids;
  }

  private async submitCode(
    baseUrl: string,
    payload: Record<string, unknown>,
  ): Promise<string> {
    const res = await this.fetchWithRetry(`${baseUrl}/submissions?base64_encoded=false&wait=false`, {
      method: 'POST',
      headers: this.buildHeaders(),
      body: JSON.stringify(payload),
    });

    const body = (await res.json()) as Judge0SubmissionResponse;
    if (!body || typeof body.token !== 'string' || body.token.trim().length === 0) {
      throw new Error('INVALID_PROVIDER_RESPONSE');
    }
    return body.token.trim();
  }

  private async pollSubmission(
    baseUrl: string,
    token: string,
  ): Promise<Judge0SubmissionResponse> {
    const deadline = Date.now() + this.getPollTimeoutMs();
    let delayMs = INITIAL_POLL_DELAY_MS;
    const encodedToken = encodeURIComponent(token);

    while (Date.now() < deadline) {
      const res = await this.fetchWithRetry(
        `${baseUrl}/submissions/${encodedToken}?base64_encoded=false&fields=status_id,status,time,memory,compile_output,stderr`,
        {
          method: 'GET',
          headers: this.buildHeaders(),
        },
      );

      const body = (await res.json()) as Judge0SubmissionResponse;
      if (!body || typeof body !== 'object') {
        throw new Error('INVALID_PROVIDER_RESPONSE');
      }

      const statusId = body.status?.id ?? body.status_id;
      if (typeof statusId !== 'number') {
        throw new Error('INVALID_PROVIDER_RESPONSE');
      }

      // 1 = In Queue, 2 = Processing; any status >= 3 is terminal
      if (statusId >= 3) {
        return body;
      }

      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) {
        break;
      }
      await this.sleep(Math.min(delayMs, remainingMs));
      delayMs = Math.min(delayMs * 2, MAX_POLL_DELAY_MS);
    }

    throw new Error('POLL_TIMEOUT');
  }

  private async fetchWithRetry(url: string, init: RequestInit): Promise<Response> {
    const maxRetries = this.getMaxRetries();
    const timeoutMs = this.getRequestTimeoutMs();
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(url, { ...init, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        // Retry only on transient rate-limit (429) or 5xx server failures
        if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
          lastError = new Error(`Judge0 returned HTTP ${response.status}`);
          await this.sleep(INITIAL_POLL_DELAY_MS * Math.pow(2, attempt));
          continue;
        }
        throw new Error(`Judge0 returned HTTP ${response.status}`);
      } catch (error) {
        lastError = error;
        const isHttpFinal =
          error instanceof Error &&
          /^Judge0 returned HTTP (4\d\d)$/.test(error.message) &&
          error.message !== 'Judge0 returned HTTP 429';
        if (isHttpFinal || attempt >= maxRetries) {
          throw error;
        }
        await this.sleep(INITIAL_POLL_DELAY_MS * Math.pow(2, attempt));
      } finally {
        clearTimeout(timer);
      }
    }

    throw lastError instanceof Error ? lastError : new Error('Judge0 request failed');
  }

  private sanitizeDiagnostic(raw: string | null | undefined): string | undefined {
    if (!raw || typeof raw !== 'string') return undefined;
    // Strip control chars and truncate to avoid bloating DB or leaking internal paths
    const cleaned = raw
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/\/box\/[^\s:]*/g, '[sandbox]')
      .trim();
    if (!cleaned) return undefined;
    return cleaned.length > MAX_ERROR_SUMMARY_LENGTH
      ? `${cleaned.slice(0, MAX_ERROR_SUMMARY_LENGTH)}…`
      : cleaned;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
