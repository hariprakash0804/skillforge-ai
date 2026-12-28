import { randomBytes } from 'node:crypto';
import { Algorithm, hash as argon2Hash } from '@node-rs/argon2';
import {
  AssessmentInvitationStatus,
  AssessmentStatus,
  AttemptStatus,
  DifficultyLevel,
  EvaluationStatus,
  MembershipStatus,
  OrganizationStatus,
  PrismaClient,
  QuestionStatus,
  QuestionType,
  UserRole,
  UserStatus,
} from '@prisma/client';

/**
 * SkillForge AI — Safe, Idempotent Controlled Beta Demo Seed Script (Stage 20.4)
 *
 * SAFETY GUARDRAILS:
 *   - Uses strictly synthetic `@demo.skillforge.test` accounts and fictional data.
 *   - Refuses to run when NODE_ENV=production unless BOTH ALLOW_BETA_DEMO_SEED=true
 *     and CLI flag `--confirm-demo-seed` are explicitly supplied.
 *   - Never prints passwords or secrets to stdout/stderr.
 *   - 100% idempotent: safe to re-run without duplicating records or overwriting unrelated data.
 */

const DEMO_ORG_SLUG = 'skillforge-beta-demo';
const DEMO_ASSESSMENT_ID = '11111111-2222-4333-8444-555555550001';
const DEMO_Q1_ID = '11111111-2222-4333-8444-555555550101';
const DEMO_Q2_ID = '11111111-2222-4333-8444-555555550102';
const DEMO_Q3_ID = '11111111-2222-4333-8444-555555550103';
const DEMO_Q_CODE_ID = '11111111-2222-4333-8444-555555550104';
const DEMO_ATTEMPT_EVALUATED_ID = '11111111-2222-4333-8444-555555550201';
const DEMO_ATTEMPT_EVALUATED_2_ID = '11111111-2222-4333-8444-555555550202';

function assertSafeEnvironment(): void {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl) {
    throw new Error('SAFETY ABORT: DATABASE_URL is not set.');
  }

  const parsed = new URL(dbUrl);
  const isProdEnv = process.env.NODE_ENV === 'production';
  const explicitOverride =
    process.env.ALLOW_BETA_DEMO_SEED === 'true' && process.argv.includes('--confirm-demo-seed');

  if (isProdEnv && !explicitOverride) {
    throw new Error(
      'SAFETY ABORT: Refusing to seed in NODE_ENV=production without ALLOW_BETA_DEMO_SEED=true and --confirm-demo-seed.',
    );
  }

  if (parsed.hostname.includes('neon.tech') && !explicitOverride) {
    throw new Error(
      'SAFETY ABORT: Refusing to seed remote Neon database without ALLOW_BETA_DEMO_SEED=true and --confirm-demo-seed.',
    );
  }
}

async function hashPassword(password: string): Promise<string> {
  return argon2Hash(password, { algorithm: Algorithm.Argon2id });
}

async function upsertDemoUser(
  prisma: PrismaClient,
  params: {
    email: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    passwordHash: string;
  },
) {
  return prisma.user.upsert({
    where: { email: params.email },
    create: {
      email: params.email,
      passwordHash: params.passwordHash,
      firstName: params.firstName,
      lastName: params.lastName,
      role: params.role,
      status: UserStatus.ACTIVE,
      isVerified: true,
      isActive: true,
    },
    update: {}, // Never overwrite existing user fields or passwords
  });
}

async function main(): Promise<void> {
  assertSafeEnvironment();

  const configuredPassword = process.env.DEMO_SEED_PASSWORD?.trim();
  const ephemeralPassword =
    configuredPassword && configuredPassword.length >= 12
      ? configuredPassword
      : `SfDemo!${randomBytes(12).toString('base64url')}9aA`;
  const passwordHash = await hashPassword(ephemeralPassword);

  const prisma = new PrismaClient();
  try {
    await prisma.$connect();

    const org = await prisma.organization.upsert({
      where: { slug: DEMO_ORG_SLUG },
      create: {
        name: 'SkillForge Beta Demo Corp (Synthetic)',
        slug: DEMO_ORG_SLUG,
        description: 'Synthetic demo organization for controlled beta walkthroughs.',
        status: OrganizationStatus.ACTIVE,
        isActive: true,
      },
      update: {},
    });

    const admin = await upsertDemoUser(prisma, {
      email: 'admin@demo.skillforge.test',
      firstName: 'Demo',
      lastName: 'Admin',
      role: UserRole.ORGANIZATION_ADMIN,
      passwordHash,
    });
    const recruiter = await upsertDemoUser(prisma, {
      email: 'recruiter@demo.skillforge.test',
      firstName: 'Demo',
      lastName: 'Recruiter',
      role: UserRole.RECRUITER,
      passwordHash,
    });
    const candidates = await Promise.all([
      upsertDemoUser(prisma, {
        email: 'candidate.one@demo.skillforge.test',
        firstName: 'Avery',
        lastName: 'Candidate',
        role: UserRole.CANDIDATE,
        passwordHash,
      }),
      upsertDemoUser(prisma, {
        email: 'candidate.two@demo.skillforge.test',
        firstName: 'Jordan',
        lastName: 'Candidate',
        role: UserRole.CANDIDATE,
        passwordHash,
      }),
      upsertDemoUser(prisma, {
        email: 'candidate.three@demo.skillforge.test',
        firstName: 'Sam',
        lastName: 'Candidate',
        role: UserRole.CANDIDATE,
        passwordHash,
      }),
    ]);

    await prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: org.id, userId: admin.id } },
      create: {
        organizationId: org.id,
        userId: admin.id,
        role: UserRole.ORGANIZATION_ADMIN,
        status: MembershipStatus.ACTIVE,
      },
      update: {},
    });
    await prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: org.id, userId: recruiter.id } },
      create: {
        organizationId: org.id,
        userId: recruiter.id,
        role: UserRole.RECRUITER,
        status: MembershipStatus.ACTIVE,
      },
      update: {},
    });

    for (const c of candidates) {
      await prisma.candidateProfile.upsert({
        where: { userId: c.id },
        create: {
          userId: c.id,
          headline: 'Synthetic Beta Candidate Profile',
          bio: 'Fictional profile generated by seed-beta-demo.ts for pilot testing.',
          location: 'Remote (Demo)',
          skills: ['TypeScript', 'PostgreSQL', 'REST APIs'],
          education: [],
          experience: [],
        },
        update: {},
      });
    }

    const mcqDefinitions = [
      {
        id: DEMO_Q1_ID,
        title: 'HTTP Status for Missing Authentication',
        description: 'Which HTTP status code indicates that authentication is required?',
        category: 'Web Fundamentals',
        difficulty: DifficultyLevel.EASY,
        options: ['200 OK', '401 Unauthorized', '404 Not Found', '500 Internal Server Error'],
        correctOrder: 1,
      },
      {
        id: DEMO_Q2_ID,
        title: 'PostgreSQL Composite Index Order',
        description: 'Which column should generally lead a B-tree index for `WHERE org_id = ? ORDER BY created_at DESC`?',
        category: 'Databases',
        difficulty: DifficultyLevel.MEDIUM,
        options: ['created_at', 'org_id', 'Either has identical selectivity', 'Neither; use hash index'],
        correctOrder: 1,
      },
      {
        id: DEMO_Q3_ID,
        title: 'Refresh Token Security Storage',
        description: 'How should refresh tokens be stored in a relational database?',
        category: 'Security',
        difficulty: DifficultyLevel.MEDIUM,
        options: ['Plaintext JWT string', 'Base64 encoded', 'Cryptographic hash (e.g., SHA-256)', 'In browser localStorage'],
        correctOrder: 2,
      },
    ];

    for (const qDef of mcqDefinitions) {
      const existing = await prisma.question.findUnique({ where: { id: qDef.id } });
      if (!existing) {
        await prisma.question.create({
          data: {
            id: qDef.id,
            organizationId: org.id,
            createdById: admin.id,
            title: qDef.title,
            description: qDef.description,
            type: QuestionType.MCQ_SINGLE,
            difficulty: qDef.difficulty,
            category: qDef.category,
            tags: ['beta-demo', 'synthetic'],
            marks: 10,
            negativeMarks: 0,
            estimatedTimeMinutes: 2,
            answerKey: { correctOptionOrder: qDef.correctOrder },
            status: QuestionStatus.ACTIVE,
            options: {
              create: qDef.options.map((text, order) => ({ text, order })),
            },
          },
        });
      }
    }

    const existingCoding = await prisma.question.findUnique({ where: { id: DEMO_Q_CODE_ID } });
    if (!existingCoding) {
      await prisma.question.create({
        data: {
          id: DEMO_Q_CODE_ID,
          organizationId: org.id,
          createdById: admin.id,
          title: 'Sum Two Numbers (Coding Sandbox Demo)',
          description:
            'Write a function that reads two integers and returns their sum. Note: Automated execution requires a provisioned Judge0 CE sandbox; otherwise evaluations report BLOCKED.',
          type: QuestionType.CODING,
          difficulty: DifficultyLevel.EASY,
          category: 'Algorithms',
          tags: ['beta-demo', 'judge0-pending'],
          marks: 20,
          estimatedTimeMinutes: 10,
          codingConfig: {
            supportedLanguages: ['javascript', 'python'],
            timeLimitMs: 2000,
            memoryLimitMb: 128,
            starterCode: {
              javascript: 'function sum(a, b) {\n  return a + b;\n}\n',
              python: 'def sum_two(a, b):\n    return a + b\n',
            },
          },
          status: QuestionStatus.ACTIVE,
          testCases: {
            create: [
              { input: '2 3', expectedOutput: '5', isHidden: false, order: 0 },
              { input: '-4 10', expectedOutput: '6', isHidden: true, order: 1 },
            ],
          },
        },
      });
    }

    const assessment = await prisma.assessment.upsert({
      where: { id: DEMO_ASSESSMENT_ID },
      create: {
        id: DEMO_ASSESSMENT_ID,
        organizationId: org.id,
        title: 'Beta Demo — Full-Stack Fundamentals',
        description: 'Synthetic MCQ screening assessment for controlled beta evaluation.',
        instructions: 'Answer all questions before the timer expires. Answers autosave automatically.',
        status: AssessmentStatus.PUBLISHED,
        durationMinutes: 30,
        totalMarks: 30,
        passingMarks: 20,
        randomizeQuestions: false,
        randomizeOptions: false,
        allowBackNavigation: true,
        maxAttempts: 2,
        createdById: admin.id,
        publishedAt: new Date(),
      },
      update: {},
    });

    const mcqIds = [DEMO_Q1_ID, DEMO_Q2_ID, DEMO_Q3_ID];
    for (let i = 0; i < mcqIds.length; i += 1) {
      await prisma.assessmentQuestion.upsert({
        where: { assessmentId_questionId: { assessmentId: assessment.id, questionId: mcqIds[i] } },
        create: { assessmentId: assessment.id, questionId: mcqIds[i], order: i },
        update: {},
      });
    }

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const invRows = [];
    for (const c of candidates) {
      const inv = await prisma.assessmentInvitation.upsert({
        where: { assessmentId_email: { assessmentId: assessment.id, email: c.email } },
        create: {
          assessmentId: assessment.id,
          candidateId: c.id,
          email: c.email,
          status: AssessmentInvitationStatus.ACCEPTED,
          acceptedAt: new Date(),
          expiresAt,
          invitedById: recruiter.id,
        },
        update: {},
      });
      invRows.push(inv);
    }

    const sampleAttempts = [
      { id: DEMO_ATTEMPT_EVALUATED_ID, candidate: candidates[0], inv: invRows[0], answers: [1, 1, 2], score: 30, passed: true },
      { id: DEMO_ATTEMPT_EVALUATED_2_ID, candidate: candidates[1], inv: invRows[1], answers: [1, 0, 0], score: 10, passed: false },
    ];

    for (const s of sampleAttempts) {
      const startedAt = new Date(Date.now() - 45 * 60 * 1000);
      const submittedAt = new Date(Date.now() - 30 * 60 * 1000);
      const attempt = await prisma.assessmentAttempt.upsert({
        where: { id: s.id },
        create: {
          id: s.id,
          assessmentId: assessment.id,
          candidateId: s.candidate.id,
          invitationId: s.inv.id,
          status: AttemptStatus.EVALUATED,
          startedAt,
          submittedAt,
          expiresAt: new Date(startedAt.getTime() + 30 * 60 * 1000),
          durationSeconds: 1800,
          score: s.score,
          totalMarks: 30,
        },
        update: {},
      });

      for (let i = 0; i < mcqIds.length; i += 1) {
        await prisma.candidateAnswer.upsert({
          where: { attemptId_questionId: { attemptId: attempt.id, questionId: mcqIds[i] } },
          create: {
            attemptId: attempt.id,
            questionId: mcqIds[i],
            answer: { selectedOptionOrder: s.answers[i] },
            submittedAt,
          },
          update: {},
        });
      }

      const evaluation = await prisma.evaluation.upsert({
        where: { attemptId: attempt.id },
        create: {
          attemptId: attempt.id,
          status: EvaluationStatus.COMPLETED,
          totalMarks: 30,
          obtainedMarks: s.score,
          percentage: Number(((s.score / 30) * 100).toFixed(2)),
          passed: s.passed,
          startedAt: submittedAt,
          completedAt: submittedAt,
        },
        update: {},
      });

      for (let i = 0; i < mcqIds.length; i += 1) {
        const expected = mcqDefinitions[i].correctOrder;
        const marks = s.answers[i] === expected ? 10 : 0;
        await prisma.questionEvaluation.upsert({
          where: { evaluationId_questionId: { evaluationId: evaluation.id, questionId: mcqIds[i] } },
          create: {
            evaluationId: evaluation.id,
            questionId: mcqIds[i],
            status: EvaluationStatus.COMPLETED,
            obtainedMarks: marks,
            maximumMarks: 10,
            feedback: marks === 10 ? 'Correct answer (synthetic demo seed).' : 'Incorrect answer (synthetic demo seed).',
            isAiGenerated: false,
            needsHumanReview: false,
          },
          update: {},
        });
      }
    }

    console.log(
      JSON.stringify({
        status: 'ok',
        organizationSlug: org.slug,
        organizationId: org.id,
        assessmentId: assessment.id,
        usersEnsured: 5,
        questionsEnsured: 4,
        evaluatedAttemptsEnsured: 2,
        passwordSource: configuredPassword ? 'DEMO_SEED_PASSWORD env var' : 'ephemeral random (not logged)',
      }),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : 'Beta demo seed failed');
  process.exit(1);
});
