import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssessmentStatus,
  DifficultyLevel,
  Prisma,
  Question,
  QuestionOption,
  QuestionStatus,
  QuestionType,
  TestCase,
} from '@prisma/client';
import type {
  CodingConfig,
  PaginatedResponse,
  QuestionSummary,
} from '@skillforge/shared-types';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  BulkCreateQuestionsDto,
  CreateQuestionDto,
  QueryQuestionsDto,
  UpdateQuestionDto,
} from './dto/question.dto';

type QuestionWithRelations = Question & {
  options: QuestionOption[];
  testCases: TestCase[];
};

@Injectable()
export class QuestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async create(
    organizationId: string,
    dto: CreateQuestionDto,
    actorId: string,
  ): Promise<QuestionSummary> {
    this.validateQuestionContent(dto.type, dto.options, dto.answerKey, dto.testCases);

    const created = await this.prisma.$transaction(async (tx) => {
      const question = await tx.question.create({
        data: {
          organizationId,
          createdById: actorId,
          title: dto.title.trim(),
          description: dto.description.trim(),
          type: dto.type,
          difficulty: dto.difficulty ?? DifficultyLevel.MEDIUM,
          category: dto.category.trim(),
          tags: this.normalizeTags(dto.tags),
          marks: dto.marks ?? 1,
          negativeMarks: dto.negativeMarks ?? 0,
          estimatedTimeMinutes: dto.estimatedTimeMinutes ?? 2,
          explanation: dto.explanation?.trim() || null,
          answerKey: dto.answerKey ? (dto.answerKey as Prisma.InputJsonValue) : undefined,
          codingConfig: dto.codingConfig
            ? (dto.codingConfig as unknown as Prisma.InputJsonValue)
            : undefined,
          status: QuestionStatus.ACTIVE,
          options: dto.options?.length
            ? {
                create: dto.options.map((opt, idx) => ({
                  text: opt.text.trim(),
                  order: opt.order ?? idx,
                })),
              }
            : undefined,
          testCases: dto.testCases?.length
            ? {
                create: dto.testCases.map((tc, idx) => ({
                  input: tc.input,
                  expectedOutput: tc.expectedOutput,
                  isHidden: tc.isHidden,
                  order: tc.order ?? idx,
                })),
              }
            : undefined,
        },
        include: {
          options: { orderBy: { order: 'asc' } },
          testCases: { orderBy: { order: 'asc' } },
        },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'QUESTION_CREATED',
          entityType: 'Question',
          entityId: question.id,
          metadata: { title: question.title, type: question.type, difficulty: question.difficulty },
        },
        tx,
      );

      return question;
    });

    return this.mapQuestion(created, true);
  }

  async bulkCreate(
    organizationId: string,
    dto: BulkCreateQuestionsDto,
    actorId: string,
  ): Promise<{ createdCount: number; items: QuestionSummary[] }> {
    const items: QuestionSummary[] = [];
    for (const questionDto of dto.questions) {
      items.push(await this.create(organizationId, questionDto, actorId));
    }
    return { createdCount: items.length, items };
  }

  async list(
    organizationId: string,
    query: QueryQuestionsDto,
  ): Promise<PaginatedResponse<QuestionSummary>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const tagList = query.tags
      ? query.tags
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      : [];

    const where: Prisma.QuestionWhereInput = {
      organizationId,
      status: QuestionStatus.ACTIVE,
      ...(query.type ? { type: query.type } : {}),
      ...(query.difficulty ? { difficulty: query.difficulty } : {}),
      ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
      ...(tagList.length > 0 ? { tags: { hasSome: tagList } } : {}),
      ...(query.minMarks !== undefined || query.maxMarks !== undefined
        ? {
            marks: {
              ...(query.minMarks !== undefined ? { gte: query.minMarks } : {}),
              ...(query.maxMarks !== undefined ? { lte: query.maxMarks } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
              { category: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.question.findMany({
        where,
        include: {
          options: { orderBy: { order: 'asc' } },
          testCases: { orderBy: { order: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.question.count({ where }),
    ]);

    return {
      items: items.map((q) => this.mapQuestion(q, true)),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getById(organizationId: string, questionId: string): Promise<QuestionSummary> {
    const question = await this.prisma.question.findFirst({
      where: { id: questionId, organizationId },
      include: {
        options: { orderBy: { order: 'asc' } },
        testCases: { orderBy: { order: 'asc' } },
      },
    });
    if (!question) {
      throw new NotFoundException('Question not found');
    }
    return this.mapQuestion(question, true);
  }

  async update(
    organizationId: string,
    questionId: string,
    dto: UpdateQuestionDto,
    actorId: string,
  ): Promise<QuestionSummary> {
    const existing = await this.prisma.question.findFirst({
      where: { id: questionId, organizationId },
      include: { options: true, testCases: true },
    });
    if (!existing) {
      throw new NotFoundException('Question not found');
    }

    const nextType = dto.type ?? existing.type;
    const nextOptions = dto.options ?? existing.options;
    const nextAnswerKey =
      dto.answerKey ?? (existing.answerKey as Record<string, unknown> | null) ?? undefined;
    const nextTestCases = dto.testCases ?? existing.testCases;

    this.validateQuestionContent(nextType, nextOptions, nextAnswerKey, nextTestCases);

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.options) {
        await tx.questionOption.deleteMany({ where: { questionId } });
      }
      if (dto.testCases) {
        await tx.testCase.deleteMany({ where: { questionId } });
      }

      const question = await tx.question.update({
        where: { id: questionId },
        data: {
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
          ...(dto.type !== undefined ? { type: dto.type } : {}),
          ...(dto.difficulty !== undefined ? { difficulty: dto.difficulty } : {}),
          ...(dto.category !== undefined ? { category: dto.category.trim() } : {}),
          ...(dto.tags !== undefined ? { tags: this.normalizeTags(dto.tags) } : {}),
          ...(dto.marks !== undefined ? { marks: dto.marks } : {}),
          ...(dto.negativeMarks !== undefined ? { negativeMarks: dto.negativeMarks } : {}),
          ...(dto.estimatedTimeMinutes !== undefined
            ? { estimatedTimeMinutes: dto.estimatedTimeMinutes }
            : {}),
          ...(dto.explanation !== undefined ? { explanation: dto.explanation.trim() || null } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.answerKey !== undefined
            ? { answerKey: dto.answerKey as Prisma.InputJsonValue }
            : {}),
          ...(dto.codingConfig !== undefined
            ? { codingConfig: dto.codingConfig as unknown as Prisma.InputJsonValue }
            : {}),
          ...(dto.options
            ? {
                options: {
                  create: dto.options.map((opt, idx) => ({
                    text: opt.text.trim(),
                    order: opt.order ?? idx,
                  })),
                },
              }
            : {}),
          ...(dto.testCases
            ? {
                testCases: {
                  create: dto.testCases.map((tc, idx) => ({
                    input: tc.input,
                    expectedOutput: tc.expectedOutput,
                    isHidden: tc.isHidden,
                    order: tc.order ?? idx,
                  })),
                },
              }
            : {}),
        },
        include: {
          options: { orderBy: { order: 'asc' } },
          testCases: { orderBy: { order: 'asc' } },
        },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'QUESTION_UPDATED',
          entityType: 'Question',
          entityId: questionId,
          metadata: { changedFields: Object.keys(dto) },
        },
        tx,
      );

      return question;
    });

    return this.mapQuestion(updated, true);
  }

  async remove(
    organizationId: string,
    questionId: string,
    actorId: string,
  ): Promise<{ message: string }> {
    const existing = await this.prisma.question.findFirst({
      where: { id: questionId, organizationId },
    });
    if (!existing) {
      throw new NotFoundException('Question not found');
    }

    const publishedLink = await this.prisma.assessmentQuestion.findFirst({
      where: {
        questionId,
        assessment: { status: AssessmentStatus.PUBLISHED },
      },
    });
    if (publishedLink) {
      throw new BadRequestException(
        'Cannot delete a question assigned to a published assessment. Archive it or duplicate the assessment instead.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.question.update({
        where: { id: questionId },
        data: { status: QuestionStatus.ARCHIVED },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'QUESTION_ARCHIVED',
          entityType: 'Question',
          entityId: questionId,
        },
        tx,
      );
    });

    return { message: 'Question archived successfully' };
  }

  async listCategories(organizationId: string): Promise<string[]> {
    const rows = await this.prisma.question.findMany({
      where: { organizationId, status: QuestionStatus.ACTIVE },
      select: { category: true },
      distinct: ['category'],
      orderBy: { category: 'asc' },
    });
    return rows.map((r) => r.category);
  }

  async listTags(organizationId: string): Promise<string[]> {
    const rows = await this.prisma.question.findMany({
      where: { organizationId, status: QuestionStatus.ACTIVE },
      select: { tags: true },
    });
    const set = new Set<string>();
    for (const row of rows) {
      for (const tag of row.tags) {
        set.add(tag);
      }
    }
    return Array.from(set).sort();
  }

  validateQuestionContent(
    type: QuestionType,
    options?: Array<{ text: string; order: number }>,
    answerKey?: Record<string, unknown>,
    testCases?: Array<{ input: string; expectedOutput: string; isHidden: boolean }>,
  ): void {
    if (type === QuestionType.MCQ_SINGLE) {
      if (!options || options.length < 2) {
        throw new BadRequestException('MCQ_SINGLE questions require at least 2 options');
      }
      if (!answerKey || typeof answerKey.correctOptionOrder !== 'number') {
        throw new BadRequestException('MCQ_SINGLE questions require answerKey.correctOptionOrder');
      }
    }

    if (type === QuestionType.MCQ_MULTIPLE) {
      if (!options || options.length < 2) {
        throw new BadRequestException('MCQ_MULTIPLE questions require at least 2 options');
      }
      if (
        !answerKey ||
        !Array.isArray(answerKey.correctOptionOrders) ||
        answerKey.correctOptionOrders.length === 0
      ) {
        throw new BadRequestException(
          'MCQ_MULTIPLE questions require answerKey.correctOptionOrders',
        );
      }
    }

    if (type === QuestionType.TRUE_FALSE) {
      if (!answerKey || typeof answerKey.correctAnswer !== 'boolean') {
        throw new BadRequestException(
          'TRUE_FALSE questions require boolean answerKey.correctAnswer',
        );
      }
    }

    if (type === QuestionType.SHORT_ANSWER) {
      if (!answerKey || typeof answerKey.expectedAnswer !== 'string' || !answerKey.expectedAnswer.trim()) {
        throw new BadRequestException(
          'SHORT_ANSWER questions require answerKey.expectedAnswer',
        );
      }
    }

    if (type === QuestionType.CODING) {
      if (!testCases || testCases.length === 0) {
        throw new BadRequestException('CODING questions require at least one test case');
      }
    }
  }

  /**
   * Maps a Question record. When includeSecrets is false (candidate-facing APIs),
   * answerKey, explanation, and hidden test cases are stripped completely.
   */
  mapQuestion(question: QuestionWithRelations, includeSecrets: boolean): QuestionSummary {
    return {
      id: question.id,
      organizationId: question.organizationId,
      createdById: question.createdById,
      title: question.title,
      description: question.description,
      type: question.type as QuestionSummary['type'],
      difficulty: question.difficulty as QuestionSummary['difficulty'],
      category: question.category,
      tags: question.tags,
      marks: question.marks,
      negativeMarks: question.negativeMarks,
      estimatedTimeMinutes: question.estimatedTimeMinutes,
      ...(includeSecrets
        ? {
            explanation: question.explanation,
            answerKey: (question.answerKey as Record<string, unknown> | null) ?? null,
          }
        : {}),
      status: question.status as QuestionSummary['status'],
      options: question.options.map((opt) => ({
        id: opt.id,
        text: opt.text,
        order: opt.order,
      })),
      testCases: question.testCases
        .filter((tc) => includeSecrets || !tc.isHidden)
        .map((tc) => ({
          id: tc.id,
          input: tc.input,
          expectedOutput: tc.expectedOutput,
          isHidden: tc.isHidden,
          order: tc.order,
        })),
      codingConfig: (question.codingConfig as CodingConfig | null) ?? null,
      createdAt: question.createdAt.toISOString(),
      updatedAt: question.updatedAt.toISOString(),
    };
  }

  private normalizeTags(tags?: string[]): string[] {
    if (!tags) return [];
    return Array.from(new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean)));
  }
}
