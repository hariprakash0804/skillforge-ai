import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Assessment,
  AssessmentQuestion,
  AssessmentSection,
  AssessmentStatus,
  Prisma,
  Question,
  QuestionOption,
  TestCase,
} from '@prisma/client';
import type { AssessmentSummary, PaginatedResponse } from '@skillforge/shared-types';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { QuestionsService } from '../questions/questions.service';
import type {
  AssessmentQuestionInputDto,
  AssessmentSectionInputDto,
  CreateAssessmentDto,
  QueryAssessmentsDto,
  UpdateAssessmentDto,
} from './dto/assessment.dto';

type AssessmentWithDetails = Assessment & {
  sections: AssessmentSection[];
  questions: Array<
    AssessmentQuestion & {
      question: Question & {
        options: QuestionOption[];
        testCases: TestCase[];
      };
    }
  >;
};

@Injectable()
export class AssessmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly questionsService: QuestionsService,
    private readonly auditService: AuditService,
  ) {}

  async create(
    organizationId: string,
    dto: CreateAssessmentDto,
    actorId: string,
  ): Promise<AssessmentSummary> {
    const questionIds = (dto.questions ?? []).map((q) => q.questionId);
    const verifiedQuestions = await this.verifyOrgQuestions(organizationId, questionIds);
    const totalMarks = this.calculateTotalMarks(dto.questions ?? [], verifiedQuestions);

    const created = await this.prisma.$transaction(async (tx) => {
      const assessment = await tx.assessment.create({
        data: {
          organizationId,
          createdById: actorId,
          title: dto.title.trim(),
          description: dto.description?.trim() || null,
          instructions: dto.instructions?.trim() || null,
          status: AssessmentStatus.DRAFT,
          durationMinutes: dto.durationMinutes ?? 60,
          totalMarks,
          passingMarks: dto.passingMarks ?? 0,
          randomizeQuestions: dto.randomizeQuestions ?? false,
          randomizeOptions: dto.randomizeOptions ?? false,
          allowBackNavigation: dto.allowBackNavigation ?? true,
          maxAttempts: dto.maxAttempts ?? 1,
          startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
          endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
        },
      });

      const sectionMap = await this.createSections(tx, assessment.id, dto.sections);
      await this.createQuestionLinks(tx, assessment.id, dto.questions, sectionMap);

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'ASSESSMENT_CREATED',
          entityType: 'Assessment',
          entityId: assessment.id,
          metadata: { title: assessment.title, totalMarks },
        },
        tx,
      );

      return tx.assessment.findUniqueOrThrow({
        where: { id: assessment.id },
        include: this.detailInclude(),
      });
    });

    return this.mapAssessment(created, true);
  }

  async list(
    organizationId: string,
    query: QueryAssessmentsDto,
  ): Promise<PaginatedResponse<AssessmentSummary>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const where: Prisma.AssessmentWhereInput = {
      organizationId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.assessment.findMany({
        where,
        include: {
          _count: { select: { questions: true } },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      this.prisma.assessment.count({ where }),
    ]);

    return {
      items: items.map((a) => ({
        id: a.id,
        organizationId: a.organizationId,
        title: a.title,
        description: a.description,
        instructions: a.instructions,
        status: a.status as AssessmentSummary['status'],
        durationMinutes: a.durationMinutes,
        totalMarks: a.totalMarks,
        passingMarks: a.passingMarks,
        randomizeQuestions: a.randomizeQuestions,
        randomizeOptions: a.randomizeOptions,
        allowBackNavigation: a.allowBackNavigation,
        maxAttempts: a.maxAttempts,
        startsAt: a.startsAt ? a.startsAt.toISOString() : null,
        endsAt: a.endsAt ? a.endsAt.toISOString() : null,
        createdById: a.createdById,
        publishedAt: a.publishedAt ? a.publishedAt.toISOString() : null,
        questionCount: a._count.questions,
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
      })),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getById(organizationId: string, assessmentId: string): Promise<AssessmentSummary> {
    const assessment = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, organizationId },
      include: this.detailInclude(),
    });
    if (!assessment) {
      throw new NotFoundException('Assessment not found');
    }
    return this.mapAssessment(assessment, true);
  }

  async update(
    organizationId: string,
    assessmentId: string,
    dto: UpdateAssessmentDto,
    actorId: string,
  ): Promise<AssessmentSummary> {
    const existing = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, organizationId },
      include: { questions: { include: { question: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Assessment not found');
    }

    if (existing.status !== AssessmentStatus.DRAFT) {
      throw new BadRequestException(
        'Published or archived assessments are immutable. Duplicate the assessment to make changes.',
      );
    }

    let nextTotalMarks = existing.totalMarks;
    if (dto.questions) {
      const verified = await this.verifyOrgQuestions(
        organizationId,
        dto.questions.map((q) => q.questionId),
      );
      nextTotalMarks = this.calculateTotalMarks(dto.questions, verified);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      let sectionMap = new Map<string, string>();
      if (dto.sections) {
        await tx.assessmentQuestion.deleteMany({ where: { assessmentId } });
        await tx.assessmentSection.deleteMany({ where: { assessmentId } });
        sectionMap = await this.createSections(tx, assessmentId, dto.sections);
      } else if (dto.questions) {
        await tx.assessmentQuestion.deleteMany({ where: { assessmentId } });
      }

      if (dto.questions) {
        await this.createQuestionLinks(tx, assessmentId, dto.questions, sectionMap);
      }

      await tx.assessment.update({
        where: { id: assessmentId },
        data: {
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() || null } : {}),
          ...(dto.instructions !== undefined
            ? { instructions: dto.instructions.trim() || null }
            : {}),
          ...(dto.durationMinutes !== undefined ? { durationMinutes: dto.durationMinutes } : {}),
          ...(dto.passingMarks !== undefined ? { passingMarks: dto.passingMarks } : {}),
          totalMarks: nextTotalMarks,
          ...(dto.randomizeQuestions !== undefined
            ? { randomizeQuestions: dto.randomizeQuestions }
            : {}),
          ...(dto.randomizeOptions !== undefined ? { randomizeOptions: dto.randomizeOptions } : {}),
          ...(dto.allowBackNavigation !== undefined
            ? { allowBackNavigation: dto.allowBackNavigation }
            : {}),
          ...(dto.maxAttempts !== undefined ? { maxAttempts: dto.maxAttempts } : {}),
          ...(dto.startsAt !== undefined
            ? { startsAt: dto.startsAt ? new Date(dto.startsAt) : null }
            : {}),
          ...(dto.endsAt !== undefined ? { endsAt: dto.endsAt ? new Date(dto.endsAt) : null } : {}),
        },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'ASSESSMENT_UPDATED',
          entityType: 'Assessment',
          entityId: assessmentId,
          metadata: { changedFields: Object.keys(dto), totalMarks: nextTotalMarks },
        },
        tx,
      );

      return tx.assessment.findUniqueOrThrow({
        where: { id: assessmentId },
        include: this.detailInclude(),
      });
    });

    return this.mapAssessment(updated, true);
  }

  async publish(
    organizationId: string,
    assessmentId: string,
    actorId: string,
  ): Promise<AssessmentSummary> {
    const assessment = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, organizationId },
      include: this.detailInclude(),
    });
    if (!assessment) {
      throw new NotFoundException('Assessment not found');
    }

    if (assessment.status !== AssessmentStatus.DRAFT) {
      throw new BadRequestException('Only DRAFT assessments can be published');
    }

    // Completeness validation
    if (!assessment.title.trim()) {
      throw new BadRequestException('Assessment title is required before publishing');
    }
    if (assessment.durationMinutes < 1) {
      throw new BadRequestException('Assessment duration must be at least 1 minute');
    }
    if (assessment.questions.length === 0) {
      throw new BadRequestException('Assessment must contain at least one question to publish');
    }

    const totalMarks = assessment.questions.reduce(
      (sum, link) => sum + (link.marksOverride ?? link.question.marks),
      0,
    );
    if (totalMarks <= 0) {
      throw new BadRequestException('Total marks must be greater than zero');
    }
    if (assessment.passingMarks < 0 || assessment.passingMarks > totalMarks) {
      throw new BadRequestException('Passing marks must be between 0 and total marks');
    }

    for (const link of assessment.questions) {
      this.questionsService.validateQuestionContent(
        link.question.type,
        link.question.options,
        (link.question.answerKey as Record<string, unknown> | null) ?? undefined,
        link.question.testCases,
      );
    }

    const snapshot = this.mapAssessment(assessment, true);
    const now = new Date();

    const published = await this.prisma.$transaction(async (tx) => {
      await tx.assessment.update({
        where: { id: assessmentId },
        data: {
          status: AssessmentStatus.PUBLISHED,
          totalMarks,
          publishedAt: now,
          publishedSnapshot: snapshot as unknown as Prisma.InputJsonValue,
        },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'ASSESSMENT_PUBLISHED',
          entityType: 'Assessment',
          entityId: assessmentId,
          metadata: { title: assessment.title, totalMarks, questionCount: assessment.questions.length },
        },
        tx,
      );

      return tx.assessment.findUniqueOrThrow({
        where: { id: assessmentId },
        include: this.detailInclude(),
      });
    });

    return this.mapAssessment(published, true);
  }

  async archive(
    organizationId: string,
    assessmentId: string,
    actorId: string,
  ): Promise<{ message: string }> {
    const assessment = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, organizationId },
    });
    if (!assessment) {
      throw new NotFoundException('Assessment not found');
    }
    if (assessment.status === AssessmentStatus.ARCHIVED) {
      return { message: 'Assessment is already archived' };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.assessment.update({
        where: { id: assessmentId },
        data: { status: AssessmentStatus.ARCHIVED },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'ASSESSMENT_ARCHIVED',
          entityType: 'Assessment',
          entityId: assessmentId,
        },
        tx,
      );
    });

    return { message: 'Assessment archived successfully' };
  }

  async remove(
    organizationId: string,
    assessmentId: string,
    actorId: string,
  ): Promise<{ message: string }> {
    const assessment = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, organizationId },
    });
    if (!assessment) {
      throw new NotFoundException('Assessment not found');
    }
    if (assessment.status === AssessmentStatus.PUBLISHED) {
      throw new BadRequestException(
        'Published assessments cannot be deleted. Archive the assessment instead.',
      );
    }

    return this.archive(organizationId, assessmentId, actorId);
  }

  async duplicate(
    organizationId: string,
    assessmentId: string,
    actorId: string,
  ): Promise<AssessmentSummary> {
    const source = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, organizationId },
      include: this.detailInclude(),
    });
    if (!source) {
      throw new NotFoundException('Assessment not found');
    }

    const duplicated = await this.prisma.$transaction(async (tx) => {
      const copy = await tx.assessment.create({
        data: {
          organizationId,
          createdById: actorId,
          title: `${source.title} (Copy)`.slice(0, 200),
          description: source.description,
          instructions: source.instructions,
          status: AssessmentStatus.DRAFT,
          durationMinutes: source.durationMinutes,
          totalMarks: source.totalMarks,
          passingMarks: source.passingMarks,
          randomizeQuestions: source.randomizeQuestions,
          randomizeOptions: source.randomizeOptions,
          allowBackNavigation: source.allowBackNavigation,
          maxAttempts: source.maxAttempts,
          startsAt: null,
          endsAt: null,
        },
      });

      const oldToNewSection = new Map<string, string>();
      for (const sec of source.sections) {
        const createdSec = await tx.assessmentSection.create({
          data: {
            assessmentId: copy.id,
            title: sec.title,
            description: sec.description,
            order: sec.order,
          },
        });
        oldToNewSection.set(sec.id, createdSec.id);
      }

      if (source.questions.length > 0) {
        await tx.assessmentQuestion.createMany({
          data: source.questions.map((link) => ({
            assessmentId: copy.id,
            sectionId: link.sectionId ? (oldToNewSection.get(link.sectionId) ?? null) : null,
            questionId: link.questionId,
            order: link.order,
            marksOverride: link.marksOverride,
          })),
        });
      }

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'ASSESSMENT_DUPLICATED',
          entityType: 'Assessment',
          entityId: copy.id,
          metadata: { sourceAssessmentId: source.id },
        },
        tx,
      );

      return tx.assessment.findUniqueOrThrow({
        where: { id: copy.id },
        include: this.detailInclude(),
      });
    });

    return this.mapAssessment(duplicated, true);
  }

  private async verifyOrgQuestions(
    organizationId: string,
    questionIds: string[],
  ): Promise<Map<string, number>> {
    if (questionIds.length === 0) {
      return new Map();
    }

    const uniqueIds = Array.from(new Set(questionIds));
    const found = await this.prisma.question.findMany({
      where: {
        id: { in: uniqueIds },
        organizationId,
      },
      select: { id: true, marks: true },
    });

    if (found.length !== uniqueIds.length) {
      throw new ForbiddenException(
        'One or more questions do not exist or belong to a different organization',
      );
    }

    return new Map(found.map((q) => [q.id, q.marks]));
  }

  private calculateTotalMarks(
    links: AssessmentQuestionInputDto[],
    marksByQuestionId: Map<string, number>,
  ): number {
    return links.reduce(
      (sum, link) => sum + (link.marksOverride ?? marksByQuestionId.get(link.questionId) ?? 0),
      0,
    );
  }

  private async createSections(
    tx: Prisma.TransactionClient,
    assessmentId: string,
    sections?: AssessmentSectionInputDto[],
  ): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    if (!sections?.length) return map;

    for (let i = 0; i < sections.length; i++) {
      const sec = sections[i];
      const created = await tx.assessmentSection.create({
        data: {
          assessmentId,
          title: sec.title.trim(),
          description: sec.description?.trim() || null,
          order: sec.order ?? i,
        },
      });
      if (sec.clientKey) {
        map.set(sec.clientKey, created.id);
      }
    }
    return map;
  }

  private async createQuestionLinks(
    tx: Prisma.TransactionClient,
    assessmentId: string,
    questions: AssessmentQuestionInputDto[] | undefined,
    sectionMap: Map<string, string>,
  ): Promise<void> {
    if (!questions?.length) return;

    await tx.assessmentQuestion.createMany({
      data: questions.map((q, idx) => ({
        assessmentId,
        sectionId: q.sectionClientKey
          ? (sectionMap.get(q.sectionClientKey) ?? null)
          : (q.sectionId ?? null),
        questionId: q.questionId,
        order: q.order ?? idx,
        marksOverride: q.marksOverride ?? null,
      })),
    });
  }

  private detailInclude() {
    return {
      sections: { orderBy: { order: 'asc' as const } },
      questions: {
        orderBy: { order: 'asc' as const },
        include: {
          question: {
            include: {
              options: { orderBy: { order: 'asc' as const } },
              testCases: { orderBy: { order: 'asc' as const } },
            },
          },
        },
      },
    };
  }

  private mapAssessment(
    assessment: AssessmentWithDetails,
    includeSecrets: boolean,
  ): AssessmentSummary {
    return {
      id: assessment.id,
      organizationId: assessment.organizationId,
      title: assessment.title,
      description: assessment.description,
      instructions: assessment.instructions,
      status: assessment.status as AssessmentSummary['status'],
      durationMinutes: assessment.durationMinutes,
      totalMarks: assessment.totalMarks,
      passingMarks: assessment.passingMarks,
      randomizeQuestions: assessment.randomizeQuestions,
      randomizeOptions: assessment.randomizeOptions,
      allowBackNavigation: assessment.allowBackNavigation,
      maxAttempts: assessment.maxAttempts,
      startsAt: assessment.startsAt ? assessment.startsAt.toISOString() : null,
      endsAt: assessment.endsAt ? assessment.endsAt.toISOString() : null,
      createdById: assessment.createdById,
      publishedAt: assessment.publishedAt ? assessment.publishedAt.toISOString() : null,
      questionCount: assessment.questions.length,
      sections: assessment.sections.map((s) => ({
        id: s.id,
        title: s.title,
        description: s.description,
        order: s.order,
      })),
      questions: assessment.questions.map((link) => ({
        id: link.id,
        sectionId: link.sectionId,
        questionId: link.questionId,
        order: link.order,
        marksOverride: link.marksOverride,
        question: this.questionsService.mapQuestion(link.question, includeSecrets),
      })),
      createdAt: assessment.createdAt.toISOString(),
      updatedAt: assessment.updatedAt.toISOString(),
    };
  }
}
