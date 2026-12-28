import { ConfigService } from '@nestjs/config';
import { EvaluationJobStatus, EvaluationStatus, QuestionType } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { AiAnswerEvaluator } from './ai-answer-evaluator.service';
import { CodingEvaluationService } from './coding-evaluation.service';
import { EvaluationWorker } from './evaluation-worker.service';
import { EvaluationService } from './evaluation.service';
import { ObjectiveGrader } from './objective-grader.service';
import { ScoreAggregator } from './score-aggregator.service';

describe('Phase 6 Evaluation Engine', () => {
  const grader = new ObjectiveGrader();
  const aggregator = new ScoreAggregator();

  it('grades MCQ_SINGLE accurately and applies negative marking', () => {
    expect(
      grader.grade(
        QuestionType.MCQ_SINGLE,
        { correctOptionOrder: 2 },
        { selectedOptionOrder: 2 },
        5,
        1,
      ).obtainedMarks,
    ).toBe(5);

    expect(
      grader.grade(
        QuestionType.MCQ_SINGLE,
        { correctOptionOrder: 2 },
        { selectedOptionOrder: 0 },
        5,
        1.5,
      ).obtainedMarks,
    ).toBe(-1.5);
  });

  it('supports MCQ_MULTIPLE partial credit', () => {
    const res = grader.grade(
      QuestionType.MCQ_MULTIPLE,
      { correctOptionOrders: [0, 2], allowPartialCredit: true },
      { selectedOptionOrders: [0] },
      4,
      0,
    );
    expect(res.obtainedMarks).toBe(2);
    expect(res.status).toBe(EvaluationStatus.COMPLETED);
  });

  it('grades TRUE_FALSE deterministically', () => {
    expect(
      grader.grade(QuestionType.TRUE_FALSE, { correctAnswer: false }, { value: false }, 2)
        .obtainedMarks,
    ).toBe(2);
  });

  it('normalizes SHORT_ANSWER with Unicode NFKC, whitespace, case, and alternatives', () => {
    const res = grader.grade(
      QuestionType.SHORT_ANSWER,
      { expectedAnswer: 'Binary Search', acceptedAlternatives: ['O(log n)'] },
      { text: '   o(log   n)  ' },
      3,
    );
    expect(res.obtainedMarks).toBe(3);
    expect(res.status).toBe(EvaluationStatus.COMPLETED);
  });

  it('flags unmatched SHORT_ANSWER for AI/manual review', () => {
    const res = grader.grade(
      QuestionType.SHORT_ANSWER,
      { expectedAnswer: 'Hash Table' },
      { text: 'dictionary lookup structure' },
      4,
    );
    expect(res.status).toBe(EvaluationStatus.NEEDS_REVIEW);
    expect(res.needsHumanReview).toBe(true);
  });

  it('returns BLOCKED when JUDGE0_API_URL is not configured and hides test case inputs', async () => {
    const config = { get: jest.fn(() => undefined) } as unknown as ConfigService;
    const coding = new CodingEvaluationService(config);

    const res = await coding.evaluate(
      'console.log(1)',
      'javascript',
      [
        { input: '1', expectedOutput: '1', isHidden: false },
        { input: 'SECRET_INPUT', expectedOutput: 'SECRET_OUT', isHidden: true },
      ],
      10,
    );

    expect(res.status).toBe(EvaluationStatus.BLOCKED);
    expect(res.executionDetails.configured).toBe(false);
    expect(JSON.stringify(res)).not.toContain('SECRET_INPUT');
    expect(JSON.stringify(res)).not.toContain('SECRET_OUT');
  });

  it('produces schema-validated AI-assisted short-answer evaluation output', async () => {
    const config = { get: jest.fn(() => 'mock') } as unknown as ConfigService;
    const ai = new AiAnswerEvaluator(config);

    const res = await ai.evaluateShortAnswer(
      'Explain memoization',
      'caching function results to avoid redundant computation',
      'Memoization means caching function results.',
      5,
    );

    expect(res.isAiGenerated).toBe(true);
    expect(res.score).toBeGreaterThan(0);
    expect(res.score).toBeLessThanOrEqual(5);
    expect(res.confidence).toBeGreaterThanOrEqual(0);
    expect(res.confidence).toBeLessThanOrEqual(1);
    expect(Array.isArray(res.evidence)).toBe(true);
  });

  it('aggregates scores with non-negative floor and pass/fail calculation', () => {
    const agg = aggregator.aggregate(
      [
        { obtainedMarks: 5, maximumMarks: 5 },
        { obtainedMarks: -1, maximumMarks: 5 },
      ],
      4,
    );
    expect(agg).toEqual({
      totalMarks: 10,
      obtainedMarks: 4,
      percentage: 40,
      passed: true,
    });

    const floored = aggregator.aggregate([{ obtainedMarks: -3, maximumMarks: 5 }], 1);
    expect(floored.obtainedMarks).toBe(0);
    expect(floored.passed).toBe(false);
  });

  it('skips duplicate job execution when atomic worker lease claim loses', async () => {
    const prismaMock = {
      evaluationJob: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      evaluation: {
        findUnique: jest.fn(),
      },
    } as unknown as PrismaService;

    const config = { get: jest.fn(() => undefined) } as unknown as ConfigService;
    const worker = new EvaluationWorker(
      prismaMock,
      grader,
      new CodingEvaluationService(config),
      new AiAnswerEvaluator(config),
      aggregator,
    );

    await worker.processEvaluation('eval-1', 'job-1');

    expect(prismaMock.evaluation.findUnique).not.toHaveBeenCalled();
  });

  it('recovers expired worker leases to QUEUED or DEAD_LETTER', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prismaMock = {
      evaluationJob: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'job-retry', attempts: 1, maxAttempts: 3 },
          { id: 'job-dead', attempts: 3, maxAttempts: 3 },
        ]),
        updateMany,
      },
    } as unknown as PrismaService;

    const config = { get: jest.fn(() => undefined) } as unknown as ConfigService;
    const worker = new EvaluationWorker(
      prismaMock,
      grader,
      new CodingEvaluationService(config),
      new AiAnswerEvaluator(config),
      aggregator,
    );

    const summary = await worker.recoverStaleJobs();

    expect(summary).toEqual({ requeued: 1, deadLettered: 1 });
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'job-retry', status: EvaluationJobStatus.RUNNING },
        data: expect.objectContaining({ status: EvaluationJobStatus.QUEUED }),
      }),
    );
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'job-dead', status: EvaluationJobStatus.RUNNING },
        data: expect.objectContaining({ status: EvaluationJobStatus.DEAD_LETTER }),
      }),
    );
  });

  it('aborts result persistence if worker loses its lease before completion', async () => {
    const upsertMock = jest.fn();
    const evalUpdateMock = jest.fn();
    const jobUpdateManyMock = jest
      .fn()
      // Claim succeeds
      .mockResolvedValueOnce({ count: 1 })
      // Completion lease-ownership fencing check fails (lease expired/reclaimed)
      .mockResolvedValueOnce({ count: 0 });

    const prismaMock = {
      evaluationJob: { updateMany: jobUpdateManyMock },
      evaluation: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'eval-1',
          attemptId: 'att-1',
          attempt: {
            answers: [],
            assessment: { passingMarks: 5, questions: [] },
          },
        }),
        update: evalUpdateMock,
      },
      questionEvaluation: { upsert: upsertMock },
      assessmentAttempt: { update: jest.fn() },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    } as unknown as PrismaService;

    const config = { get: jest.fn(() => undefined) } as unknown as ConfigService;
    const worker = new EvaluationWorker(
      prismaMock,
      grader,
      new CodingEvaluationService(config),
      new AiAnswerEvaluator(config),
      aggregator,
    );

    await worker.processEvaluation('eval-1', 'job-1');

    // Only the initial PROCESSING update happened; never persisted final results or FAILED status
    expect(upsertMock).not.toHaveBeenCalled();
    expect(evalUpdateMock).toHaveBeenCalledTimes(1);
    expect(evalUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: EvaluationStatus.PROCESSING }),
      }),
    );
  });

  it('recursively strips nested hidden test cases, tokens, and secrets from candidate executionDetails', () => {
    const svc = new EvaluationService(
      {} as never,
      {} as never,
      new ScoreAggregator(),
      {} as never,
    );
    const sanitized = (
      svc as unknown as {
        sanitizeExecutionDetails: (
          d: Record<string, unknown> | null,
          includeOrg: boolean,
        ) => Record<string, unknown> | null;
      }
    ).sanitizeExecutionDetails(
      {
        provider: 'judge0',
        passedCount: 1,
        nested: {
          expectedOutput: 'TOP_SECRET',
          authToken: 'TOKEN_LEAK',
          hiddenTestCases: [{ input: 'X' }],
          visibleCount: 1,
        },
        items: [{ compileOutput: 'RAW_ERR', status: 'ok' }],
      },
      false,
    );

    const text = JSON.stringify(sanitized);
    expect(text).toContain('judge0');
    expect(text).toContain('"visibleCount":1');
    expect(text).not.toContain('TOP_SECRET');
    expect(text).not.toContain('TOKEN_LEAK');
    expect(text).not.toContain('hiddenTestCases');
    expect(text).not.toContain('RAW_ERR');
  });

  it('does not overwrite Evaluation status to FAILED if worker lost lease before error handler ran', async () => {
    const evalUpdateMock = jest.fn().mockResolvedValue({});
    const jobUpdateManyMock = jest
      .fn()
      .mockResolvedValueOnce({ count: 1 }) // claim succeeds
      .mockResolvedValueOnce({ count: 0 }); // lease already lost on catch-block release

    const prismaMock = {
      evaluationJob: {
        updateMany: jobUpdateManyMock,
        findUnique: jest.fn().mockResolvedValue({ id: 'job-1', attempts: 1, maxAttempts: 3 }),
      },
      evaluation: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'eval-1',
          attemptId: 'att-1',
          attempt: {
            answers: [],
            assessment: {
              passingMarks: 5,
              questions: [
                {
                  questionId: 'q-1',
                  marksOverride: null,
                  question: {
                    id: 'q-1',
                    type: 'MCQ_SINGLE',
                    marks: 10,
                    negativeMarks: 0,
                    answerKey: null,
                    testCases: [],
                  },
                },
              ],
            },
          },
        }),
        update: evalUpdateMock,
      },
      $transaction: jest.fn().mockRejectedValue(new Error('DB transient disconnect')),
    };

    const config = { get: jest.fn(() => undefined) } as unknown as ConfigService;
    const worker = new EvaluationWorker(
      prismaMock as never,
      new ObjectiveGrader(),
      new CodingEvaluationService(config),
      new AiAnswerEvaluator(config),
      new ScoreAggregator(),
    );

    await worker.processEvaluation('eval-1', 'job-1');

    // Only initial PROCESSING update occurred; catch block did not clobber recovered worker state
    expect(evalUpdateMock).toHaveBeenCalledTimes(1);
    expect(evalUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: EvaluationStatus.PROCESSING }),
      }),
    );
  });
});
