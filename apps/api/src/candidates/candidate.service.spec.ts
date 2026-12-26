import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import {
  AssessmentInvitationStatus,
  AssessmentStatus,
  AttemptStatus,
  DifficultyLevel,
  QuestionStatus,
  QuestionType,
  UserRole,
} from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import type { EmailService } from '../email/email.service';
import type { PrismaService } from '../prisma/prisma.service';
import { QuestionsService } from '../questions/questions.service';
import { CandidateService } from './candidate.service';

describe('CandidateService', () => {
  let service: CandidateService;
  let auditMock: { record: jest.Mock };
  let questionsService: QuestionsService;
  let prismaMock: {
    candidateProfile: { findUnique: jest.Mock; create: jest.Mock; upsert: jest.Mock };
    assessment: { findFirst: jest.Mock; findUnique: jest.Mock };
    assessmentInvitation: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    assessmentAttempt: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    candidateAnswer: {
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    user: { findUnique: jest.Mock };
    $transaction: jest.Mock;
  };

  const now = new Date('2026-01-01T00:00:00.000Z');
  const candidateUser = { id: 'cand-1', email: 'cand@example.com', role: UserRole.CANDIDATE };

  const publishedAssessment = {
    id: 'assess-1',
    organizationId: 'org-1',
    title: 'Backend Screen',
    description: null,
    instructions: 'Read carefully',
    status: AssessmentStatus.PUBLISHED,
    durationMinutes: 60,
    totalMarks: 10,
    passingMarks: 6,
    allowBackNavigation: true,
    maxAttempts: 1,
    startsAt: null,
    endsAt: null,
    questions: [
      {
        questionId: 'q-1',
        sectionId: null,
        order: 0,
        marksOverride: null,
        question: {
          id: 'q-1',
          organizationId: 'org-1',
          createdById: 'rec-1',
          title: 'Secret Question',
          description: 'Pick one',
          type: QuestionType.MCQ_SINGLE,
          difficulty: DifficultyLevel.EASY,
          category: 'JS',
          tags: [],
          marks: 10,
          negativeMarks: 0,
          estimatedTimeMinutes: 2,
          explanation: 'Secret explanation',
          answerKey: { correctOptionOrder: 1 },
          codingConfig: null,
          status: QuestionStatus.ACTIVE,
          options: [
            { id: 'o1', questionId: 'q-1', text: 'A', order: 0 },
            { id: 'o2', questionId: 'q-1', text: 'B', order: 1 },
          ],
          testCases: [],
          createdAt: now,
          updatedAt: now,
        },
      },
    ],
  };

  beforeEach(() => {
    prismaMock = {
      candidateProfile: { findUnique: jest.fn(), create: jest.fn(), upsert: jest.fn() },
      assessment: { findFirst: jest.fn(), findUnique: jest.fn() },
      assessmentInvitation: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      assessmentAttempt: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      candidateAnswer: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      user: { findUnique: jest.fn() },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    };
    auditMock = { record: jest.fn().mockResolvedValue(undefined) };
    questionsService = new QuestionsService(
      prismaMock as unknown as PrismaService,
      auditMock as unknown as AuditService,
    );
    const emailMock = {
      sendAssessmentInvitation: jest.fn().mockResolvedValue({ status: 'MOCK_DEV', provider: 'mock' }),
    } as unknown as EmailService;
    service = new CandidateService(
      prismaMock as unknown as PrismaService,
      questionsService,
      auditMock as unknown as AuditService,
      emailMock,
    );
  });

  it('rejects unsupported resume MIME types', async () => {
    await expect(
      service.recordResumeUpload('cand-1', {
        fileName: 'malware.exe',
        contentType: 'application/x-msdownload',
        sizeBytes: 1024,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks inviting candidates to DRAFT assessments', async () => {
    prismaMock.assessment.findFirst.mockResolvedValue({
      ...publishedAssessment,
      status: AssessmentStatus.DRAFT,
    });

    await expect(
      service.inviteCandidateToAssessment(
        'org-1',
        'assess-1',
        { email: 'cand@example.com' },
        'rec-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('strips answerKey and explanation from attempt snapshot on start', async () => {
    prismaMock.assessment.findUnique.mockResolvedValue(publishedAssessment);
    prismaMock.assessmentInvitation.findFirst.mockResolvedValue({
      id: 'inv-1',
      status: AssessmentInvitationStatus.ACCEPTED,
      expiresAt: new Date(Date.now() + 60_000),
    });
    prismaMock.assessmentAttempt.findMany.mockResolvedValue([]);
    prismaMock.assessmentAttempt.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'att-1',
        ...data,
      }),
    );

    await service.startAttempt('assess-1', candidateUser);

    const createdData = prismaMock.assessmentAttempt.create.mock.calls[0][0].data;
    const snapQ = createdData.snapshot.questions[0].question;
    expect(snapQ.answerKey).toBeUndefined();
    expect(snapQ.explanation).toBeUndefined();
  });

  it('enforces attempt limit on start', async () => {
    prismaMock.assessment.findUnique.mockResolvedValue(publishedAssessment);
    prismaMock.assessmentInvitation.findFirst.mockResolvedValue({
      id: 'inv-1',
      status: AssessmentInvitationStatus.ACCEPTED,
      expiresAt: new Date(Date.now() + 60_000),
    });
    prismaMock.assessmentAttempt.findMany.mockResolvedValue([
      {
        id: 'att-old',
        status: AttemptStatus.SUBMITTED,
        expiresAt: new Date(Date.now() - 60_000),
      },
    ]);

    await expect(service.startAttempt('assess-1', candidateUser)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('denies access to another candidate attempt (IDOR protection)', async () => {
    prismaMock.assessmentAttempt.findUnique.mockResolvedValue({
      id: 'att-other',
      candidateId: 'someone-else',
      status: AttemptStatus.IN_PROGRESS,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(service.getAttempt('att-other', 'cand-1')).rejects.toThrow(ForbiddenException);
  });

  it('rejects stale answer autosave with ConflictException (409)', async () => {
    prismaMock.assessmentAttempt.findUnique.mockResolvedValue({
      id: 'att-1',
      candidateId: 'cand-1',
      status: AttemptStatus.IN_PROGRESS,
      expiresAt: new Date(Date.now() + 60_000),
      snapshot: {
        questions: [{ questionId: 'q-1', question: { type: QuestionType.MCQ_SINGLE } }],
      },
    });
    prismaMock.candidateAnswer.findUnique.mockResolvedValue({
      id: 'ans-1',
      clientVersion: 5,
    });

    await expect(
      service.saveAnswer(
        'att-1',
        'q-1',
        { answer: { selectedOptionOrder: 0 }, clientVersion: 3 },
        'cand-1',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('makes submitAttempt idempotent', async () => {
    const submittedAttempt = {
      id: 'att-1',
      assessmentId: 'assess-1',
      candidateId: 'cand-1',
      invitationId: 'inv-1',
      assessmentVersion: 1,
      status: AttemptStatus.SUBMITTED,
      startedAt: now,
      submittedAt: now,
      expiresAt: new Date(Date.now() + 60_000),
      durationSeconds: 3600,
      score: null,
      totalMarks: 10,
    };
    prismaMock.assessmentAttempt.findUnique.mockResolvedValue(submittedAttempt);

    const result = await service.submitAttempt('att-1', 'cand-1');
    expect(result.status).toBe(AttemptStatus.SUBMITTED);
    expect(prismaMock.assessmentAttempt.update).not.toHaveBeenCalled();
  });

  it('blocks saving answers after server-authoritative expiration', async () => {
    prismaMock.assessmentAttempt.findUnique.mockResolvedValue({
      id: 'att-exp',
      candidateId: 'cand-1',
      status: AttemptStatus.IN_PROGRESS,
      expiresAt: new Date(Date.now() - 10_000),
    });
    prismaMock.assessmentAttempt.update.mockResolvedValue({
      id: 'att-exp',
      candidateId: 'cand-1',
      status: AttemptStatus.EXPIRED,
      expiresAt: new Date(Date.now() - 10_000),
    });

    await expect(
      service.saveAnswer(
        'att-exp',
        'q-1',
        { answer: { selectedOptionOrder: 0 } },
        'cand-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
