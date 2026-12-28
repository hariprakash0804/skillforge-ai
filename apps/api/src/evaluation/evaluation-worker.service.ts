import { randomUUID } from 'node:crypto';
import { hostname } from 'node:os';
import { Injectable, Logger } from '@nestjs/common';
import {
  AttemptStatus,
  EvaluationJobStatus,
  EvaluationStatus,
  Prisma,
  QuestionType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AiAnswerEvaluator } from './ai-answer-evaluator.service';
import { CodingEvaluationService } from './coding-evaluation.service';
import { ObjectiveGrader } from './objective-grader.service';
import { ScoreAggregator } from './score-aggregator.service';

const LEASE_DURATION_MS = 5 * 60 * 1000;

class StaleLeaseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StaleLeaseError';
  }
}

@Injectable()
export class EvaluationWorker {
  private readonly logger = new Logger(EvaluationWorker.name);
  private readonly workerId = `worker-${hostname()}-${process.pid}-${randomUUID().slice(0, 8)}`;

  constructor(
    private readonly prisma: PrismaService,
    private readonly objectiveGrader: ObjectiveGrader,
    private readonly codingEvaluator: CodingEvaluationService,
    private readonly aiEvaluator: AiAnswerEvaluator,
    private readonly scoreAggregator: ScoreAggregator,
  ) {}

  /**
   * Recovers expired RUNNING job leases back to QUEUED (or DEAD_LETTER if attempts exhausted).
   */
  async recoverStaleJobs(): Promise<{ requeued: number; deadLettered: number }> {
    const now = new Date();
    const stale = await this.prisma.evaluationJob.findMany({
      where: {
        status: EvaluationJobStatus.RUNNING,
        leaseExpiresAt: { lte: now },
      },
    });

    let requeued = 0;
    let deadLettered = 0;

    for (const job of stale) {
      if (job.attempts >= job.maxAttempts) {
        await this.prisma.evaluationJob.updateMany({
          where: { id: job.id, status: EvaluationJobStatus.RUNNING },
          data: {
            status: EvaluationJobStatus.DEAD_LETTER,
            lockedAt: null,
            lockedBy: null,
            leaseExpiresAt: null,
            errorMessage: 'Worker lease expired and max attempts reached',
          },
        });
        deadLettered += 1;
      } else {
        await this.prisma.evaluationJob.updateMany({
          where: { id: job.id, status: EvaluationJobStatus.RUNNING },
          data: {
            status: EvaluationJobStatus.QUEUED,
            lockedAt: null,
            lockedBy: null,
            leaseExpiresAt: null,
          },
        });
        requeued += 1;
      }
    }

    return { requeued, deadLettered };
  }

  async processEvaluation(evaluationId: string, jobId?: string): Promise<void> {
    const now = new Date();

    // Atomically claim the job lease so concurrent workers cannot double-process
    if (jobId) {
      const claim = await this.prisma.evaluationJob.updateMany({
        where: {
          id: jobId,
          status: { in: [EvaluationJobStatus.QUEUED, EvaluationJobStatus.FAILED] },
          OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lte: now } }],
        },
        data: {
          status: EvaluationJobStatus.RUNNING,
          startedAt: now,
          lockedAt: now,
          lockedBy: this.workerId,
          leaseExpiresAt: new Date(now.getTime() + LEASE_DURATION_MS),
          attempts: { increment: 1 },
        },
      });
      if (claim.count === 0) {
        this.logger.warn(`Job ${jobId} already claimed or completed; skipping duplicate execution.`);
        return;
      }
    }

    const evaluation = await this.prisma.evaluation.findUnique({
      where: { id: evaluationId },
      include: {
        attempt: {
          include: {
            answers: true,
            assessment: {
              include: {
                questions: {
                  orderBy: { order: 'asc' },
                  include: {
                    question: {
                      include: {
                        options: { orderBy: { order: 'asc' } },
                        testCases: { orderBy: { order: 'asc' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!evaluation) {
      return;
    }

    await this.prisma.evaluation.update({
      where: { id: evaluationId },
      data: { status: EvaluationStatus.PROCESSING, startedAt: now, errorMessage: null },
    });

    try {
      const answerMap = new Map(
        evaluation.attempt.answers.map((a) => [
          a.questionId,
          (a.answer as Record<string, unknown>) ?? {},
        ]),
      );

      const qResults: Array<{
        questionId: string;
        status: EvaluationStatus;
        obtainedMarks: number;
        maximumMarks: number;
        feedback: string;
        isAiGenerated: boolean;
        needsHumanReview: boolean;
        executionDetails?: Record<string, unknown>;
      }> = [];

      let hasBlocked = false;
      let hasNeedsReview = false;
      let hasFailed = false;

      for (const link of evaluation.attempt.assessment.questions) {
        const q = link.question;
        const maxMarks = link.marksOverride ?? q.marks;
        const candidateAnswer = answerMap.get(q.id) ?? null;
        const answerKey = (q.answerKey as Record<string, unknown> | null) ?? null;

        if (q.type === QuestionType.CODING) {
          const code = typeof candidateAnswer?.code === 'string' ? candidateAnswer.code : '';
          const language =
            typeof candidateAnswer?.language === 'string'
              ? candidateAnswer.language
              : 'javascript';
          const codingCfg = (q.codingConfig as { timeLimitMs?: number; memoryLimitMb?: number } | null) ?? {};

          const res = await this.codingEvaluator.evaluate(
            code,
            language,
            q.testCases.map((tc) => ({
              input: tc.input,
              expectedOutput: tc.expectedOutput,
              isHidden: tc.isHidden,
            })),
            maxMarks,
            codingCfg.timeLimitMs,
            codingCfg.memoryLimitMb,
          );

          if (res.status === EvaluationStatus.BLOCKED) hasBlocked = true;
          if (res.status === EvaluationStatus.FAILED) hasFailed = true;
          if (res.needsHumanReview) hasNeedsReview = true;

          qResults.push({
            questionId: q.id,
            status: res.status,
            obtainedMarks: res.obtainedMarks,
            maximumMarks: res.maximumMarks,
            feedback: res.feedback,
            isAiGenerated: false,
            needsHumanReview: res.needsHumanReview,
            executionDetails: res.executionDetails,
          });
        } else if (q.type === QuestionType.SHORT_ANSWER) {
          const det = this.objectiveGrader.grade(
            q.type,
            answerKey,
            candidateAnswer,
            maxMarks,
            q.negativeMarks,
          );

          if (det.status === EvaluationStatus.COMPLETED) {
            qResults.push({ questionId: q.id, ...det });
          } else {
            const expectedText =
              typeof answerKey?.expectedAnswer === 'string' ? answerKey.expectedAnswer : '';
            const candidateText =
              typeof candidateAnswer?.text === 'string' ? candidateAnswer.text : '';
            const ai = await this.aiEvaluator.evaluateShortAnswer(
              q.description,
              expectedText,
              candidateText,
              maxMarks,
            );
            if (ai.needsHumanReview) hasNeedsReview = true;

            qResults.push({
              questionId: q.id,
              status: ai.needsHumanReview ? EvaluationStatus.NEEDS_REVIEW : EvaluationStatus.COMPLETED,
              obtainedMarks: ai.score,
              maximumMarks: maxMarks,
              feedback: ai.rationale,
              isAiGenerated: true,
              needsHumanReview: ai.needsHumanReview,
              executionDetails: {
                provider: ai.provider,
                confidence: ai.confidence,
                evidence: ai.evidence,
              },
            });
          }
        } else {
          const det = this.objectiveGrader.grade(
            q.type,
            answerKey,
            candidateAnswer,
            maxMarks,
            q.negativeMarks,
          );
          if (det.needsHumanReview) hasNeedsReview = true;
          qResults.push({ questionId: q.id, ...det });
        }
      }

      const aggregated = this.scoreAggregator.aggregate(
        qResults.map((r) => ({ obtainedMarks: r.obtainedMarks, maximumMarks: r.maximumMarks })),
        evaluation.attempt.assessment.passingMarks,
      );

      const overallStatus = hasBlocked
        ? EvaluationStatus.BLOCKED
        : hasFailed
          ? EvaluationStatus.PARTIAL
          : hasNeedsReview
            ? EvaluationStatus.NEEDS_REVIEW
            : EvaluationStatus.COMPLETED;

      const completedAt = new Date();

      await this.prisma.$transaction(async (tx) => {
        // Fencing check: verify this worker still owns an unexpired lease before persisting results
        if (jobId) {
          const leaseConfirm = await tx.evaluationJob.updateMany({
            where: {
              id: jobId,
              status: EvaluationJobStatus.RUNNING,
              lockedBy: this.workerId,
              leaseExpiresAt: { gt: completedAt },
            },
            data: {
              status: EvaluationJobStatus.COMPLETED,
              completedAt,
              lockedAt: null,
              lockedBy: null,
              leaseExpiresAt: null,
            },
          });

          if (leaseConfirm.count === 0) {
            throw new StaleLeaseError(
              `Worker ${this.workerId} lost lease for job ${jobId}; aborting result persistence`,
            );
          }
        }

        for (const r of qResults) {
          await tx.questionEvaluation.upsert({
            where: { evaluationId_questionId: { evaluationId, questionId: r.questionId } },
            create: {
              evaluationId,
              questionId: r.questionId,
              status: r.status,
              obtainedMarks: r.obtainedMarks,
              maximumMarks: r.maximumMarks,
              feedback: r.feedback,
              isAiGenerated: r.isAiGenerated,
              needsHumanReview: r.needsHumanReview,
              executionDetails: r.executionDetails
                ? (r.executionDetails as Prisma.InputJsonValue)
                : undefined,
            },
            update: {
              status: r.status,
              obtainedMarks: r.obtainedMarks,
              maximumMarks: r.maximumMarks,
              feedback: r.feedback,
              isAiGenerated: r.isAiGenerated,
              needsHumanReview: r.needsHumanReview,
              executionDetails: r.executionDetails
                ? (r.executionDetails as Prisma.InputJsonValue)
                : undefined,
            },
          });
        }

        await tx.evaluation.update({
          where: { id: evaluationId },
          data: {
            status: overallStatus,
            totalMarks: aggregated.totalMarks,
            obtainedMarks: aggregated.obtainedMarks,
            percentage: aggregated.percentage,
            passed: overallStatus === EvaluationStatus.COMPLETED ? aggregated.passed : null,
            completedAt,
          },
        });

        await tx.assessmentAttempt.update({
          where: { id: evaluation.attemptId },
          data: {
            status: AttemptStatus.EVALUATED,
            score: aggregated.obtainedMarks,
            totalMarks: aggregated.totalMarks,
          },
        });
      });
    } catch (error) {
      // Never overwrite job/evaluation state if this worker lost its lease
      if (error instanceof StaleLeaseError) {
        this.logger.warn(error.message);
        return;
      }

      const message = error instanceof Error ? error.message : 'Evaluation failed';
      this.logger.error(`Evaluation ${evaluationId} failed: ${message}`);

      if (jobId) {
        const job = await this.prisma.evaluationJob.findUnique({ where: { id: jobId } });
        const deadLetter = job ? job.attempts >= job.maxAttempts : true;
        const release = await this.prisma.evaluationJob.updateMany({
          where: {
            id: jobId,
            status: EvaluationJobStatus.RUNNING,
            lockedBy: this.workerId,
          },
          data: {
            status: deadLetter ? EvaluationJobStatus.DEAD_LETTER : EvaluationJobStatus.FAILED,
            lockedAt: null,
            lockedBy: null,
            leaseExpiresAt: null,
            errorMessage: 'Evaluation processing failed',
          },
        });
        if (release.count === 0) {
          this.logger.warn(
            `Worker ${this.workerId} no longer owns job ${jobId}; skipping failure status overwrite`,
          );
          return;
        }
      }

      await this.prisma.evaluation.update({
        where: { id: evaluationId },
        data: { status: EvaluationStatus.FAILED, errorMessage: 'Evaluation processing failed' },
      });
    }
  }
}
