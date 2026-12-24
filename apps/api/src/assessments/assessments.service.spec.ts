import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  AssessmentStatus,
  DifficultyLevel,
  QuestionStatus,
  QuestionType,
} from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { QuestionsService } from '../questions/questions.service';
import { AssessmentsService } from './assessments.service';

describe('AssessmentsService', () => {
  let service: AssessmentsService;
  let auditMock: { record: jest.Mock };
  let questionsService: QuestionsService;
  let prismaMock: {
    question: { findMany: jest.Mock };
    assessment: {
      create: jest.Mock;
      findFirst: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      update: jest.Mock;
    };
    assessmentSection: { create: jest.Mock; deleteMany: jest.Mock };
    assessmentQuestion: { createMany: jest.Mock; deleteMany: jest.Mock };
    $transaction: jest.Mock;
  };

  const now = new Date('2026-01-01T00:00:00.000Z');
  const validQuestion = {
    id: 'q-1',
    organizationId: 'org-1',
    createdById: 'u-1',
    title: 'Binary Search',
    description: 'Complexity?',
    type: QuestionType.TRUE_FALSE,
    difficulty: DifficultyLevel.EASY,
    category: 'Algorithms',
    tags: [],
    marks: 5,
    negativeMarks: 0,
    estimatedTimeMinutes: 2,
    explanation: null,
    answerKey: { correctAnswer: true },
    codingConfig: null,
    status: QuestionStatus.ACTIVE,
    options: [],
    testCases: [],
    createdAt: now,
    updatedAt: now,
  };

  const draftAssessment = {
    id: 'a-1',
    organizationId: 'org-1',
    title: 'Backend Screen',
    description: 'Desc',
    instructions: 'Read carefully',
    status: AssessmentStatus.DRAFT,
    durationMinutes: 60,
    totalMarks: 5,
    passingMarks: 3,
    randomizeQuestions: false,
    randomizeOptions: false,
    allowBackNavigation: true,
    maxAttempts: 1,
    startsAt: null,
    endsAt: null,
    createdById: 'u-1',
    publishedAt: null,
    publishedSnapshot: null,
    createdAt: now,
    updatedAt: now,
    sections: [],
    questions: [
      {
        id: 'aq-1',
        assessmentId: 'a-1',
        sectionId: null,
        questionId: 'q-1',
        order: 0,
        marksOverride: null,
        createdAt: now,
        question: validQuestion,
      },
    ],
  };

  beforeEach(() => {
    prismaMock = {
      question: { findMany: jest.fn() },
      assessment: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        update: jest.fn(),
      },
      assessmentSection: { create: jest.fn(), deleteMany: jest.fn() },
      assessmentQuestion: { createMany: jest.fn(), deleteMany: jest.fn() },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    };
    auditMock = { record: jest.fn().mockResolvedValue(undefined) };
    questionsService = new QuestionsService(
      prismaMock as unknown as PrismaService,
      auditMock as unknown as AuditService,
    );
    service = new AssessmentsService(
      prismaMock as unknown as PrismaService,
      questionsService,
      auditMock as unknown as AuditService,
    );
  });

  it('denies cross-tenant question assignment when creating an assessment', async () => {
    prismaMock.question.findMany.mockResolvedValue([]);

    await expect(
      service.create(
        'org-1',
        {
          title: 'Cross Tenant Test',
          questions: [{ questionId: '99999999-9999-4999-8999-999999999999', order: 0 }],
        },
        'u-1',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents editing a PUBLISHED assessment (immutability)', async () => {
    prismaMock.assessment.findFirst.mockResolvedValue({
      ...draftAssessment,
      status: AssessmentStatus.PUBLISHED,
    });

    await expect(
      service.update('org-1', 'a-1', { title: 'Changed Title' }, 'u-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects publishing an assessment with zero questions or invalid passing marks', async () => {
    prismaMock.assessment.findFirst.mockResolvedValueOnce({
      ...draftAssessment,
      questions: [],
    });
    await expect(service.publish('org-1', 'a-1', 'u-1')).rejects.toThrow(BadRequestException);

    prismaMock.assessment.findFirst.mockResolvedValueOnce({
      ...draftAssessment,
      passingMarks: 99,
    });
    await expect(service.publish('org-1', 'a-1', 'u-1')).rejects.toThrow(BadRequestException);
  });

  it('publishes a valid draft assessment with immutable snapshot and audit log', async () => {
    prismaMock.assessment.findFirst.mockResolvedValue(draftAssessment);
    prismaMock.assessment.update.mockResolvedValue({
      ...draftAssessment,
      status: AssessmentStatus.PUBLISHED,
    });
    prismaMock.assessment.findUniqueOrThrow.mockResolvedValue({
      ...draftAssessment,
      status: AssessmentStatus.PUBLISHED,
      publishedAt: now,
    });

    const result = await service.publish('org-1', 'a-1', 'u-1');

    expect(result.status).toBe(AssessmentStatus.PUBLISHED);
    expect(prismaMock.assessment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: AssessmentStatus.PUBLISHED,
          publishedSnapshot: expect.any(Object),
        }),
      }),
    );
    expect(auditMock.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ASSESSMENT_PUBLISHED' }),
      prismaMock,
    );
  });

  it('duplicates an assessment into a new editable DRAFT', async () => {
    prismaMock.assessment.findFirst.mockResolvedValue({
      ...draftAssessment,
      status: AssessmentStatus.PUBLISHED,
    });
    prismaMock.assessment.create.mockResolvedValue({
      ...draftAssessment,
      id: 'a-copy',
      title: 'Backend Screen (Copy)',
      status: AssessmentStatus.DRAFT,
    });
    prismaMock.assessment.findUniqueOrThrow.mockResolvedValue({
      ...draftAssessment,
      id: 'a-copy',
      title: 'Backend Screen (Copy)',
      status: AssessmentStatus.DRAFT,
    });

    const copy = await service.duplicate('org-1', 'a-1', 'u-1');

    expect(copy.status).toBe(AssessmentStatus.DRAFT);
    expect(copy.title).toContain('(Copy)');
    expect(auditMock.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ASSESSMENT_DUPLICATED' }),
      prismaMock,
    );
  });
});
