import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DifficultyLevel, QuestionStatus, QuestionType } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { QuestionsService } from './questions.service';

describe('QuestionsService', () => {
  let service: QuestionsService;
  let auditMock: { record: jest.Mock };
  let prismaMock: {
    question: {
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    assessmentQuestion: {
      findFirst: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  const now = new Date('2026-01-01T00:00:00.000Z');
  const baseQuestion = {
    id: 'q-1',
    organizationId: 'org-1',
    createdById: 'user-1',
    title: 'Two Sum',
    description: 'Find indices of two numbers that add up to target.',
    type: QuestionType.CODING,
    difficulty: DifficultyLevel.MEDIUM,
    category: 'Algorithms',
    tags: ['arrays', 'hash-map'],
    marks: 10,
    negativeMarks: 0,
    estimatedTimeMinutes: 15,
    explanation: 'Use a hash map for O(n).',
    answerKey: { reference: 'hash-map' },
    codingConfig: { supportedLanguages: ['javascript'], starterCode: { javascript: '' } },
    status: QuestionStatus.ACTIVE,
    options: [],
    testCases: [
      { id: 'tc-1', questionId: 'q-1', input: '1 2', expectedOutput: '3', isHidden: false, order: 0 },
      { id: 'tc-2', questionId: 'q-1', input: '99 1', expectedOutput: '100', isHidden: true, order: 1 },
    ],
    createdAt: now,
    updatedAt: now,
  };

  beforeEach(() => {
    prismaMock = {
      question: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      assessmentQuestion: {
        findFirst: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    };
    auditMock = { record: jest.fn().mockResolvedValue(undefined) };
    service = new QuestionsService(
      prismaMock as unknown as PrismaService,
      auditMock as unknown as AuditService,
    );
  });

  it('rejects CODING question without test cases', async () => {
    await expect(
      service.create(
        'org-1',
        {
          title: 'Two Sum',
          description: 'Solve two sum',
          type: QuestionType.CODING,
          category: 'Algorithms',
          testCases: [],
        },
        'user-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects MCQ_SINGLE without answerKey.correctOptionOrder', async () => {
    await expect(
      service.create(
        'org-1',
        {
          title: 'Big O',
          description: 'Binary search?',
          type: QuestionType.MCQ_SINGLE,
          category: 'Algorithms',
          options: [
            { text: 'O(log n)', order: 0 },
            { text: 'O(n)', order: 1 },
          ],
        },
        'user-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('strips answerKey, explanation, and hidden test cases for candidate serialization', () => {
    const candidateView = service.mapQuestion(baseQuestion, false);

    expect(candidateView.answerKey).toBeUndefined();
    expect(candidateView.explanation).toBeUndefined();
    expect(candidateView.testCases).toHaveLength(1);
    expect(candidateView.testCases?.[0].isHidden).toBe(false);
  });

  it('blocks archiving a question assigned to a PUBLISHED assessment', async () => {
    prismaMock.question.findFirst.mockResolvedValue(baseQuestion);
    prismaMock.assessmentQuestion.findFirst.mockResolvedValue({ id: 'link-1' });

    await expect(service.remove('org-1', 'q-1', 'user-1')).rejects.toThrow(BadRequestException);
  });

  it('returns 404 when question belongs to another organization', async () => {
    prismaMock.question.findFirst.mockResolvedValue(null);

    await expect(service.getById('org-other', 'q-1')).rejects.toThrow(NotFoundException);
  });
});
