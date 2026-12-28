import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AttemptStatus,
  Evaluation,
  EvaluationJobStatus,
  EvaluationStatus,
  MembershipStatus,
  Prisma,
  QuestionEvaluation,
  UserRole,
} from '@prisma/client';
import type { EvaluationSummary, PaginatedResponse } from '@skillforge/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import type {
  OverrideQuestionScoreDto,
  QueryEvaluationsDto,
  ReviewEvaluationDto,
} from './dto/evaluation.dto';
import { EvaluationWorker } from './evaluation-worker.service';
import { ScoreAggregator } from './score-aggregator.service';

type EvaluationWithRelations = Evaluation & {
  attempt: {
    id: string;
    assessmentId: string;
    candidateId: string;
    assessment: {
      id: string;
      organizationId: string;
      title: string;
      passingMarks: number;
    };
    candidate: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
    };
  };
  questionEvaluations: QuestionEvaluation[];
};

@Injectable()
export class EvaluationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly worker: EvaluationWorker,
    private readonly scoreAggregator: ScoreAggregator,
    private readonly auditService: AuditService,
  ) {}

  async triggerEvaluation(
    attemptId: string,
    user: AuthenticatedUser,
  ): Promise<EvaluationSummary> {
    const attempt = await this.prisma.assessmentAttempt.findUnique({
      where: { id: attemptId },
      include: { assessment: true },
    });
    if (!attempt) {
      throw new NotFoundException('Assessment attempt not found');
    }

    const isOwner = attempt.candidateId === user.id;
    const isAdmin = user.role === UserRole.SUPER_ADMIN;
    if (!isOwner && !isAdmin) {
      const membership = await this.prisma.organizationMember.findUnique({
        where: {
          organizationId_userId: {
            organizationId: attempt.assessment.organizationId,
            userId: user.id,
          },
        },
      });
      if (
        !membership ||
        membership.status !== MembershipStatus.ACTIVE ||
        (membership.role !== UserRole.ORGANIZATION_ADMIN && membership.role !== UserRole.RECRUITER)
      ) {
        throw new ForbiddenException('You do not have permission to evaluate this attempt');
      }
    }

    if (
      attempt.status !== AttemptStatus.SUBMITTED &&
      attempt.status !== AttemptStatus.EXPIRED &&
      attempt.status !== AttemptStatus.EVALUATED &&
      attempt.status !== AttemptStatus.EVALUATING
    ) {
      throw new BadRequestException('Only submitted or expired attempts can be evaluated');
    }

    // Avoid duplicate evaluations for the same submitted attempt
    const existing = await this.prisma.evaluation.findUnique({
      where: { attemptId },
      include: this.detailInclude(),
    });
    if (
      existing &&
      (existing.status === EvaluationStatus.PROCESSING ||
        existing.status === EvaluationStatus.COMPLETED)
    ) {
      return this.mapEvaluation(existing, false);
    }

    const idempotencyKey = `evaluation:${attemptId}`;
    let evaluationId: string;
    let jobId: string | undefined;

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const evalRecord = await tx.evaluation.upsert({
          where: { attemptId },
          create: {
            attemptId,
            status: EvaluationStatus.PENDING,
            totalMarks: attempt.totalMarks,
          },
          update: {
            status: EvaluationStatus.PENDING,
            errorMessage: null,
          },
        });

        const jobRecord = await tx.evaluationJob.create({
          data: {
            evaluationId: evalRecord.id,
            idempotencyKey,
            status: EvaluationJobStatus.QUEUED,
            maxAttempts: 3,
          },
        });

        await tx.assessmentAttempt.update({
          where: { id: attemptId },
          data: { status: AttemptStatus.EVALUATING },
        });

        return { evaluation: evalRecord, job: jobRecord };
      });
      evaluationId = created.evaluation.id;
      jobId = created.job.id;
    } catch (error) {
      // Handle concurrent duplicate evaluation request hitting unique idempotency_key
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const duplicate = await this.prisma.evaluation.findUnique({
          where: { attemptId },
          include: this.detailInclude(),
        });
        if (duplicate) {
          return this.mapEvaluation(duplicate, false);
        }
      }
      throw error;
    }

    // Execute via persisted job worker (dev in-process fallback when BullMQ/Redis is not running)
    await this.worker.processEvaluation(evaluationId, jobId);

    const completed = await this.prisma.evaluation.findUniqueOrThrow({
      where: { id: evaluationId },
      include: this.detailInclude(),
    });

    return this.mapEvaluation(completed, false);
  }

  async getEvaluationByAttempt(
    attemptId: string,
    user: AuthenticatedUser,
  ): Promise<EvaluationSummary> {
    const evaluation = await this.prisma.evaluation.findUnique({
      where: { attemptId },
      include: this.detailInclude(),
    });
    if (!evaluation) {
      throw new NotFoundException('Evaluation not found for this attempt');
    }
    return this.authorizeAndMap(evaluation, user);
  }

  async getEvaluationById(
    evaluationId: string,
    user: AuthenticatedUser,
  ): Promise<EvaluationSummary> {
    const evaluation = await this.prisma.evaluation.findUnique({
      where: { id: evaluationId },
      include: this.detailInclude(),
    });
    if (!evaluation) {
      throw new NotFoundException('Evaluation not found');
    }
    return this.authorizeAndMap(evaluation, user);
  }

  async listCandidateResults(userId: string): Promise<EvaluationSummary[]> {
    const rows = await this.prisma.evaluation.findMany({
      where: { attempt: { candidateId: userId } },
      include: this.detailInclude(),
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.mapEvaluation(row, false));
  }

  async listForOrganization(
    organizationId: string,
    query: QueryEvaluationsDto,
  ): Promise<PaginatedResponse<EvaluationSummary>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.EvaluationWhereInput = {
      attempt: {
        assessment: { organizationId },
      },
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.evaluation.findMany({
        where,
        include: this.detailInclude(),
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.evaluation.count({ where }),
    ]);

    return {
      items: items.map((e) => this.mapEvaluation(e, true)),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getForOrganization(
    organizationId: string,
    evaluationId: string,
  ): Promise<EvaluationSummary> {
    const evaluation = await this.prisma.evaluation.findFirst({
      where: {
        id: evaluationId,
        attempt: { assessment: { organizationId } },
      },
      include: this.detailInclude(),
    });
    if (!evaluation) {
      throw new NotFoundException('Evaluation not found');
    }
    return this.mapEvaluation(evaluation, true);
  }

  async overrideQuestionScore(
    organizationId: string,
    evaluationId: string,
    questionEvaluationId: string,
    dto: OverrideQuestionScoreDto,
    actorId: string,
  ): Promise<EvaluationSummary> {
    const evaluation = await this.prisma.evaluation.findFirst({
      where: {
        id: evaluationId,
        attempt: { assessment: { organizationId } },
      },
      include: this.detailInclude(),
    });
    if (!evaluation) {
      throw new NotFoundException('Evaluation not found');
    }

    const qEval = evaluation.questionEvaluations.find((q) => q.id === questionEvaluationId);
    if (!qEval) {
      throw new NotFoundException('Question evaluation not found');
    }
    if (dto.obtainedMarks > qEval.maximumMarks) {
      throw new BadRequestException(
        `Score cannot exceed maximum marks (${qEval.maximumMarks})`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.questionEvaluation.update({
        where: { id: questionEvaluationId },
        data: {
          obtainedMarks: dto.obtainedMarks,
          ...(dto.feedback !== undefined ? { feedback: dto.feedback.trim() } : {}),
          status: EvaluationStatus.COMPLETED,
          needsHumanReview: false,
          overriddenById: actorId,
          overriddenAt: new Date(),
        },
      });

      const allQ = await tx.questionEvaluation.findMany({ where: { evaluationId } });
      const agg = this.scoreAggregator.aggregate(
        allQ.map((q) => ({ obtainedMarks: q.obtainedMarks, maximumMarks: q.maximumMarks })),
        evaluation.attempt.assessment.passingMarks,
      );

      await tx.evaluation.update({
        where: { id: evaluationId },
        data: {
          totalMarks: agg.totalMarks,
          obtainedMarks: agg.obtainedMarks,
          percentage: agg.percentage,
          passed: agg.passed,
        },
      });

      await tx.assessmentAttempt.update({
        where: { id: evaluation.attemptId },
        data: { score: agg.obtainedMarks, totalMarks: agg.totalMarks },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'EVALUATION_SCORE_OVERRIDDEN',
          entityType: 'QuestionEvaluation',
          entityId: questionEvaluationId,
          metadata: {
            evaluationId,
            previousMarks: qEval.obtainedMarks,
            newMarks: dto.obtainedMarks,
          },
        },
        tx,
      );

      return tx.evaluation.findUniqueOrThrow({
        where: { id: evaluationId },
        include: this.detailInclude(),
      });
    });

    return this.mapEvaluation(updated, true);
  }

  async markReviewed(
    organizationId: string,
    evaluationId: string,
    dto: ReviewEvaluationDto,
    actorId: string,
  ): Promise<EvaluationSummary> {
    const evaluation = await this.prisma.evaluation.findFirst({
      where: {
        id: evaluationId,
        attempt: { assessment: { organizationId } },
      },
      include: this.detailInclude(),
    });
    if (!evaluation) {
      throw new NotFoundException('Evaluation not found');
    }

    const agg = this.scoreAggregator.aggregate(
      evaluation.questionEvaluations.map((q) => ({
        obtainedMarks: q.obtainedMarks,
        maximumMarks: q.maximumMarks,
      })),
      evaluation.attempt.assessment.passingMarks,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.evaluation.update({
        where: { id: evaluationId },
        data: {
          status: EvaluationStatus.COMPLETED,
          totalMarks: agg.totalMarks,
          obtainedMarks: agg.obtainedMarks,
          percentage: agg.percentage,
          passed: agg.passed,
          reviewedById: actorId,
          reviewedAt: new Date(),
          reviewNotes: dto.reviewNotes?.trim() || null,
          completedAt: evaluation.completedAt ?? new Date(),
        },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'EVALUATION_REVIEWED',
          entityType: 'Evaluation',
          entityId: evaluationId,
          metadata: { obtainedMarks: agg.obtainedMarks, passed: agg.passed },
        },
        tx,
      );

      return tx.evaluation.findUniqueOrThrow({
        where: { id: evaluationId },
        include: this.detailInclude(),
      });
    });

    return this.mapEvaluation(updated, true);
  }

  private async authorizeAndMap(
    evaluation: EvaluationWithRelations,
    user: AuthenticatedUser,
  ): Promise<EvaluationSummary> {
    if (evaluation.attempt.candidateId === user.id) {
      return this.mapEvaluation(evaluation, false);
    }
    if (user.role === UserRole.SUPER_ADMIN) {
      return this.mapEvaluation(evaluation, true);
    }

    const membership = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: evaluation.attempt.assessment.organizationId,
          userId: user.id,
        },
      },
    });
    if (
      !membership ||
      membership.status !== MembershipStatus.ACTIVE ||
      (membership.role !== UserRole.ORGANIZATION_ADMIN && membership.role !== UserRole.RECRUITER)
    ) {
      throw new ForbiddenException('You do not have access to this evaluation');
    }

    return this.mapEvaluation(evaluation, true);
  }

  private detailInclude() {
    return {
      attempt: {
        include: {
          assessment: {
            select: { id: true, organizationId: true, title: true, passingMarks: true },
          },
          candidate: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      },
      questionEvaluations: { orderBy: { createdAt: 'asc' as const } },
    };
  }

  private sanitizeExecutionDetails(
    details: Record<string, unknown> | null,
    includeOrgDetails: boolean,
  ): Record<string, unknown> | null {
    if (!details) return null;
    if (includeOrgDetails) return details;

    // Defense-in-depth: strip any sensitive or internal execution fields for candidates
    const blockedKeys = new Set([
      'input',
      'expectedoutput',
      'expected_output',
      'stdin',
      'stdout',
      'stderr',
      'compile_output',
      'compileoutput',
      'token',
      'apikey',
      'authtoken',
      'authorization',
      'secret',
      'password',
      'testcases',
      'hiddentestcases',
    ]);
    const scrub = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map((item) => scrub(item));
      if (value && typeof value === 'object') {
        const clean: Record<string, unknown> = {};
        for (const [key, entry] of Object.entries(value)) {
          if (!blockedKeys.has(key.toLowerCase())) {
            clean[key] = scrub(entry);
          }
        }
        return clean;
      }
      return value;
    };
    return scrub(details) as Record<string, unknown>;
  }

  private mapEvaluation(
    evaluation: EvaluationWithRelations,
    includeOrgDetails: boolean,
  ): EvaluationSummary {
    return {
      id: evaluation.id,
      attemptId: evaluation.attemptId,
      assessmentId: evaluation.attempt.assessmentId,
      assessmentTitle: evaluation.attempt.assessment.title,
      ...(includeOrgDetails
        ? {
            candidateName: `${evaluation.attempt.candidate.firstName} ${evaluation.attempt.candidate.lastName}`.trim(),
            candidateEmail: evaluation.attempt.candidate.email,
          }
        : {}),
      status: evaluation.status as EvaluationSummary['status'],
      totalMarks: evaluation.totalMarks,
      obtainedMarks: evaluation.obtainedMarks,
      percentage: evaluation.percentage,
      passed: evaluation.passed,
      startedAt: evaluation.startedAt?.toISOString() ?? null,
      completedAt: evaluation.completedAt?.toISOString() ?? null,
      reviewedAt: evaluation.reviewedAt?.toISOString() ?? null,
      reviewNotes: evaluation.reviewNotes,
      errorMessage: evaluation.errorMessage,
      questions: evaluation.questionEvaluations.map((q) => ({
        id: q.id,
        evaluationId: q.evaluationId,
        questionId: q.questionId,
        status: q.status as EvaluationSummary['status'],
        obtainedMarks: q.obtainedMarks,
        maximumMarks: q.maximumMarks,
        feedback: q.feedback,
        isAiGenerated: q.isAiGenerated,
        needsHumanReview: q.needsHumanReview,
        executionDetails: this.sanitizeExecutionDetails(
          (q.executionDetails as Record<string, unknown> | null) ?? null,
          includeOrgDetails,
        ),
        overriddenAt: q.overriddenAt?.toISOString() ?? null,
      })),
      createdAt: evaluation.createdAt.toISOString(),
      updatedAt: evaluation.updatedAt.toISOString(),
    };
  }
}
