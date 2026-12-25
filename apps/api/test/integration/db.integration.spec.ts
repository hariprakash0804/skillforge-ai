import { ConfigService } from '@nestjs/config';
import {
  AssessmentStatus,
  DifficultyLevel,
  EvaluationJobStatus,
  MembershipStatus,
  OrganizationStatus,
  QuestionType,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../src/prisma/prisma.service';

const RUN_ID = randomUUID().slice(0, 8);

describe('PostgreSQL Live Integration Tests', () => {
  let prisma: PrismaService;
  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];

  beforeAll(async () => {
    const config = new ConfigService();
    prisma = new PrismaService(config);
    await prisma.$connect();
  });

  afterAll(async () => {
    // Clean up in FK-safe order (assessments/links before questions/orgs/users)
    if (createdOrgIds.length > 0) {
      await prisma.evaluation.deleteMany({
        where: { attempt: { assessment: { organizationId: { in: createdOrgIds } } } },
      });
      await prisma.assessmentAttempt.deleteMany({
        where: { assessment: { organizationId: { in: createdOrgIds } } },
      });
      await prisma.assessment.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.question.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.organization.deleteMany({ where: { id: { in: createdOrgIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  it('enforces unique email and cascades refresh tokens on user delete', async () => {
    const email = `p11-${RUN_ID}@example.test`;
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: '$argon2id$test-hash',
        firstName: 'Integ',
        lastName: 'User',
        role: UserRole.CANDIDATE,
        status: UserStatus.ACTIVE,
      },
    });
    createdUserIds.push(user.id);

    await expect(
      prisma.user.create({
        data: {
          email,
          passwordHash: '$argon2id$dup',
          firstName: 'Dup',
          lastName: 'User',
        },
      }),
    ).rejects.toThrow();

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: `hash-${RUN_ID}-1`,
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    await prisma.user.delete({ where: { id: user.id } });
    createdUserIds.pop();

    const remainingTokens = await prisma.refreshToken.count({ where: { userId: user.id } });
    expect(remainingTokens).toBe(0);
  });

  it('enforces org/member/assessment constraints and atomic evaluation job lease claiming', async () => {
    const owner = await prisma.user.create({
      data: {
        email: `p11-owner-${RUN_ID}@example.test`,
        passwordHash: '$argon2id$test-hash',
        firstName: 'Org',
        lastName: 'Owner',
        role: UserRole.RECRUITER,
      },
    });
    createdUserIds.push(owner.id);

    const org = await prisma.organization.create({
      data: {
        name: `Integ Org ${RUN_ID}`,
        slug: `p11-org-${RUN_ID}`,
        status: OrganizationStatus.ACTIVE,
      },
    });
    createdOrgIds.push(org.id);

    await prisma.organizationMember.create({
      data: {
        organizationId: org.id,
        userId: owner.id,
        role: UserRole.ORGANIZATION_ADMIN,
        status: MembershipStatus.ACTIVE,
      },
    });

    // Duplicate membership must fail unique constraint
    await expect(
      prisma.organizationMember.create({
        data: {
          organizationId: org.id,
          userId: owner.id,
          role: UserRole.RECRUITER,
        },
      }),
    ).rejects.toThrow();

    const question = await prisma.question.create({
      data: {
        organizationId: org.id,
        createdById: owner.id,
        title: `Integ Q ${RUN_ID}`,
        description: 'Integration test question',
        type: QuestionType.TRUE_FALSE,
        difficulty: DifficultyLevel.EASY,
        category: 'Testing',
        marks: 5,
        answerKey: { correctAnswer: true },
      },
    });

    const assessment = await prisma.assessment.create({
      data: {
        organizationId: org.id,
        createdById: owner.id,
        title: `Integ Assessment ${RUN_ID}`,
        status: AssessmentStatus.PUBLISHED,
        durationMinutes: 30,
        totalMarks: 5,
        passingMarks: 3,
        questions: {
          create: { questionId: question.id, order: 0 },
        },
      },
    });

    const attempt = await prisma.assessmentAttempt.create({
      data: {
        assessmentId: assessment.id,
        candidateId: owner.id,
        status: 'SUBMITTED',
        expiresAt: new Date(Date.now() + 60_000),
        durationSeconds: 1800,
        totalMarks: 5,
      },
    });

    const evaluation = await prisma.evaluation.create({
      data: { attemptId: attempt.id, totalMarks: 5 },
    });

    const idempotencyKey = `evaluation:${attempt.id}`;
    const job = await prisma.evaluationJob.create({
      data: {
        evaluationId: evaluation.id,
        idempotencyKey,
        status: EvaluationJobStatus.QUEUED,
      },
    });

    // Unique idempotency key enforced by PostgreSQL
    await expect(
      prisma.evaluationJob.create({
        data: {
          evaluationId: evaluation.id,
          idempotencyKey,
          status: EvaluationJobStatus.QUEUED,
        },
      }),
    ).rejects.toThrow();

    // Two concurrent workers racing to claim the same job -> EXACTLY ONE wins!
    const now = new Date();
    const leaseUntil = new Date(now.getTime() + 60_000);
    const [claimA, claimB] = await Promise.all([
      prisma.evaluationJob.updateMany({
        where: {
          id: job.id,
          status: EvaluationJobStatus.QUEUED,
          OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lte: now } }],
        },
        data: {
          status: EvaluationJobStatus.RUNNING,
          lockedBy: 'worker-A',
          lockedAt: now,
          leaseExpiresAt: leaseUntil,
          attempts: { increment: 1 },
        },
      }),
      prisma.evaluationJob.updateMany({
        where: {
          id: job.id,
          status: EvaluationJobStatus.QUEUED,
          OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lte: now } }],
        },
        data: {
          status: EvaluationJobStatus.RUNNING,
          lockedBy: 'worker-B',
          lockedAt: now,
          leaseExpiresAt: leaseUntil,
          attempts: { increment: 1 },
        },
      }),
    ]);

    expect(claimA.count + claimB.count).toBe(1);

    // Clean up attempt before deleting org/user due to Restrict FK on assessment
    await prisma.evaluation.delete({ where: { id: evaluation.id } });
    await prisma.assessmentAttempt.delete({ where: { id: attempt.id } });
  });
});
