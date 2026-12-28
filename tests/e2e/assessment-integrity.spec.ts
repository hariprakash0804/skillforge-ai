import { EvaluationJobStatus, type PrismaClient } from '@prisma/client';
import { expect, test } from './fixtures/auth';
import { cleanupByRunId, createE2ePrismaClient, seedSyntheticUser } from './fixtures/database';
import {
  createRunId,
  createSyntheticOrganization,
  createSyntheticUser,
} from './fixtures/test-data';

test.describe.serial('Stage 17.7 — Assessment Integrity E2E', () => {
  const runId = createRunId();
  const orgAdmin = createSyntheticUser(runId, 'int-admin');
  const candidate = createSyntheticUser(runId, 'int-cand');
  const org = createSyntheticOrganization(runId, 'int-org');

  let prisma: PrismaClient;
  let adminToken = '';
  let candToken = '';
  let orgId = '';
  let mcqQId = '';
  let codingQId = '';
  let assessmentId = '';
  let attemptId = '';
  let evaluationId = '';

  test.beforeAll(async () => {
    prisma = createE2ePrismaClient();
    await prisma.$connect();
  });

  test.afterAll(async () => {
    try {
      await cleanupByRunId(prisma, runId);
    } finally {
      await prisma.$disconnect();
    }
  });

  test('1. enforces immutable published snapshot and strips answer keys and hidden tests', async ({
    api,
  }) => {
    const orgReg = await api.registerOrganization({
      organizationName: org.name,
      name: orgAdmin.name,
      email: orgAdmin.email,
      password: orgAdmin.password,
      acceptTerms: true,
    });
    orgId = orgReg.organizationId!;
    adminToken = orgReg.accessToken;
    await seedSyntheticUser(prisma, candidate);
    candToken = (await api.login(candidate.email, candidate.password)).accessToken;

    const mcqRes = await api.post(
      `/organizations/${orgId}/questions`,
      {
        title: `Integrity MCQ ${runId}`,
        description: 'Pick the atomic isolation outcome.',
        type: 'MCQ_SINGLE',
        difficulty: 'MEDIUM',
        category: 'Databases',
        marks: 10,
        explanation: 'CONFIDENTIAL_MCQ_EXPLANATION',
        options: [
          { text: 'Option A', order: 0 },
          { text: 'Option B', order: 1 },
        ],
        answerKey: { correctOptionOrder: 1 },
      },
      adminToken,
    );
    mcqQId = ((await mcqRes.json()) as { id: string }).id;

    const codingRes = await api.post(
      `/organizations/${orgId}/questions`,
      {
        title: `Integrity Coding ${runId}`,
        description: 'Return sum of input integers.',
        type: 'CODING',
        difficulty: 'EASY',
        category: 'Algorithms',
        marks: 10,
        codingConfig: {
          supportedLanguages: ['javascript'],
          starterCode: { javascript: 'console.log(0);' },
        },
        testCases: [
          { input: '1 2', expectedOutput: '3', isHidden: false, order: 0 },
          { input: 'SECRET_HIDDEN_INPUT_42', expectedOutput: 'SECRET_HIDDEN_OUTPUT_84', isHidden: true, order: 1 },
        ],
      },
      adminToken,
    );
    codingQId = ((await codingRes.json()) as { id: string }).id;

    const aRes = await api.post(
      `/organizations/${orgId}/assessments`,
      {
        title: `Snapshot Integrity ${runId}`,
        instructions: 'Original immutable instructions',
        durationMinutes: 15,
        passingMarks: 10,
        questions: [
          { questionId: mcqQId, order: 0 },
          { questionId: codingQId, order: 1 },
        ],
      },
      adminToken,
    );
    assessmentId = ((await aRes.json()) as { id: string }).id;
    expect(
      (await api.post(`/organizations/${orgId}/assessments/${assessmentId}/publish`, undefined, adminToken)).status(),
    ).toBe(200);

    // Direct PATCH against published assessment must fail
    expect([400, 409]).toContain(
      (
        await api.patch(
          `/organizations/${orgId}/assessments/${assessmentId}`,
          { title: 'Tampered', instructions: 'Overwritten' },
          adminToken,
        )
      ).status(),
    );

    // Invite, accept, and start attempt
    const inv = await api.post(
      `/organizations/${orgId}/assessments/${assessmentId}/invitations`,
      { email: candidate.email, expiresInDays: 7 },
      adminToken,
    );
    await api.post(`/invitations/${((await inv.json()) as { id: string }).id}/accept`, undefined, candToken);

    const startRes = await api.post(`/candidate/assessments/${assessmentId}/start`, undefined, candToken);
    expect(startRes.status()).toBe(201);
    attemptId = ((await startRes.json()) as { id: string }).id;

    // Candidate questions & snapshot must never expose answerKey, explanation, or hidden test cases
    const qRes = await api.get(`/candidate/attempts/${attemptId}/questions`, candToken);
    const qText = await qRes.text();
    expect(qText).not.toContain('correctOptionOrder');
    expect(qText).not.toContain('CONFIDENTIAL_MCQ_EXPLANATION');
    expect(qText).not.toContain('SECRET_HIDDEN_INPUT_42');
    expect(qText).not.toContain('SECRET_HIDDEN_OUTPUT_84');

    // Stored DB snapshot on the attempt also excludes answerKey and hidden test cases
    const storedAttempt = await prisma.assessmentAttempt.findUnique({
      where: { id: attemptId },
      select: { snapshot: true },
    });
    const snapText = JSON.stringify(storedAttempt?.snapshot ?? {});
    expect(snapText).not.toContain('correctOptionOrder');
    expect(snapText).not.toContain('SECRET_HIDDEN_INPUT_42');
    expect(snapText).not.toContain('SECRET_HIDDEN_OUTPUT_84');
  });

  test('2. enforces server timer, concurrent autosave optimistic locking, and duplicate submit idempotency', async ({
    api,
  }) => {
    // Save version 1 then version 2
    const s1 = await api.put(
      `/candidate/attempts/${attemptId}/answers/${mcqQId}`,
      { answer: { selectedOptionOrder: 0 } },
      candToken,
    );
    expect(s1.status()).toBe(200);
    const v1 = ((await s1.json()) as { clientVersion: number }).clientVersion;

    const s2 = await api.put(
      `/candidate/attempts/${attemptId}/answers/${mcqQId}`,
      { answer: { selectedOptionOrder: 1 }, clientVersion: v1 },
      candToken,
    );
    expect(s2.status()).toBe(200);

    // Concurrent stale write using old v1 MUST fail (409/400) and leave option 1 intact
    const stale = await api.put(
      `/candidate/attempts/${attemptId}/answers/${mcqQId}`,
      { answer: { selectedOptionOrder: 0 }, clientVersion: v1 },
      candToken,
    );
    expect([400, 409]).toContain(stale.status());

    // Server-authoritative timer ignores client manipulation headers
    const statusRes = await api.get(
      `/candidate/attempts/${attemptId}/status`,
      candToken,
      { 'X-Client-Remaining-Seconds': '999999' },
    );
    expect(statusRes.status()).toBe(200);
    const statusBody = (await statusRes.json()) as { remainingSeconds: number };
    expect(statusBody.remainingSeconds).toBeLessThanOrEqual(15 * 60);

    // Duplicate concurrent submit calls stay idempotent
    const [sub1, sub2] = await Promise.all([
      api.post(`/candidate/attempts/${attemptId}/submit`, undefined, candToken),
      api.post(`/candidate/attempts/${attemptId}/submit`, undefined, candToken),
    ]);
    expect(sub1.status()).toBe(200);
    expect(sub2.status()).toBe(200);
    expect(((await sub1.json()) as { status: string }).status).toBe('SUBMITTED');
    expect(((await sub2.json()) as { status: string }).status).toBe('SUBMITTED');

    // Trigger evaluation twice -> single idempotent Evaluation & EvaluationJob created
    const [ev1, ev2] = await Promise.all([
      api.post(`/attempts/${attemptId}/evaluate`, undefined, candToken),
      api.post(`/attempts/${attemptId}/evaluate`, undefined, candToken),
    ]);
    expect(ev1.status()).toBe(200);
    expect(ev2.status()).toBe(200);
    const evalJson = (await ev1.json()) as { id: string };
    evaluationId = evalJson.id;

    // Candidate result payload must NEVER leak hidden tests or answer keys
    const candEvalText = await (await api.get(`/evaluations/${evaluationId}`, candToken)).text();
    expect(candEvalText).not.toContain('SECRET_HIDDEN_INPUT_42');
    expect(candEvalText).not.toContain('SECRET_HIDDEN_OUTPUT_84');
    expect(candEvalText).not.toContain('correctOptionOrder');

    const evalCount = await prisma.evaluation.count({ where: { attemptId } });
    expect(evalCount).toBe(1);
    const jobCount = await prisma.evaluationJob.count({ where: { evaluationId } });
    expect(jobCount).toBe(1);
  });

  test('3. verifies PostgreSQL unique idempotency key, lease recovery, and stale-worker fencing', async () => {
    // Unique idempotency key enforced by PostgreSQL
    await expect(
      prisma.evaluationJob.create({
        data: {
          evaluationId,
          idempotencyKey: `evaluation:${attemptId}`,
          status: EvaluationJobStatus.QUEUED,
        },
      }),
    ).rejects.toThrow();

    // Simulate expired RUNNING lease owned by stale worker-old
    const expiredAt = new Date(Date.now() - 60_000);
    const job = await prisma.evaluationJob.create({
      data: {
        evaluationId,
        idempotencyKey: `evaluation:${attemptId}:revision:${runId}`,
        status: EvaluationJobStatus.RUNNING,
        lockedBy: 'worker-old',
        lockedAt: expiredAt,
        leaseExpiresAt: expiredAt,
        attempts: 1,
        maxAttempts: 3,
      },
    });

    // Two workers race to recover the expired lease -> EXACTLY ONE wins!
    const now = new Date();
    const freshLease = new Date(now.getTime() + 60_000);
    const [r1, r2] = await Promise.all([
      prisma.evaluationJob.updateMany({
        where: {
          id: job.id,
          status: EvaluationJobStatus.RUNNING,
          leaseExpiresAt: { lte: now },
        },
        data: { lockedBy: 'worker-new-A', lockedAt: now, leaseExpiresAt: freshLease },
      }),
      prisma.evaluationJob.updateMany({
        where: {
          id: job.id,
          status: EvaluationJobStatus.RUNNING,
          leaseExpiresAt: { lte: now },
        },
        data: { lockedBy: 'worker-new-B', lockedAt: now, leaseExpiresAt: freshLease },
      }),
    ]);
    expect(r1.count + r2.count).toBe(1);

    // Stale worker-old attempts completion fencing -> rejected (count === 0)
    const staleComplete = await prisma.evaluationJob.updateMany({
      where: {
        id: job.id,
        status: EvaluationJobStatus.RUNNING,
        lockedBy: 'worker-old',
        leaseExpiresAt: { gt: now },
      },
      data: { status: EvaluationJobStatus.COMPLETED },
    });
    expect(staleComplete.count).toBe(0);
  });

  test('4. rejects answer writes after server expiry and marks attempt EXPIRED', async ({
    api,
  }) => {
    await prisma.assessmentAttempt.update({
      where: { id: attemptId },
      data: {
        status: 'IN_PROGRESS',
        submittedAt: null,
        expiresAt: new Date(Date.now() - 30_000),
      },
    });

    const lateSave = await api.put(
      `/candidate/attempts/${attemptId}/answers/${mcqQId}`,
      { answer: { selectedOptionOrder: 0 } },
      candToken,
    );
    expect(lateSave.status()).toBe(400);

    const updated = await prisma.assessmentAttempt.findUnique({
      where: { id: attemptId },
      select: { status: true },
    });
    expect(updated?.status).toBe('EXPIRED');
  });
});
