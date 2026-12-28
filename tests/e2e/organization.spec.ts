import type { PrismaClient } from '@prisma/client';
import { expect, loginViaUi, test } from './fixtures/auth';
import { cleanupByRunId, createE2ePrismaClient, seedSyntheticUser } from './fixtures/database';
import {
  createRunId,
  createSyntheticOrganization,
  createSyntheticUser,
} from './fixtures/test-data';

test.describe.serial('Stage 17.3 — Organization End-to-End Workflows', () => {
  const runId = createRunId();
  const orgAdmin = createSyntheticUser(runId, 'org-admin');
  const recruiter = createSyntheticUser(runId, 'recruiter');
  const candidate = createSyntheticUser(runId, 'cand');
  const org = createSyntheticOrganization(runId, 'org-flow');

  let prisma: PrismaClient;
  let adminToken = '';
  let recruiterToken = '';
  let candidateToken = '';
  let organizationId = '';
  let recruiterMemberId = '';
  let adminMemberId = '';
  let questionId = '';
  let assessmentId = '';
  let attemptId = '';
  let evaluationId = '';
  let questionEvalId = '';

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

  test('1. registers organization, signs in via organization login, and updates profile', async ({
    api,
  }) => {
    const reg = await api.registerOrganization({
      organizationName: org.name,
      name: orgAdmin.name,
      email: orgAdmin.email,
      password: orgAdmin.password,
      acceptTerms: true,
    });
    organizationId = reg.organizationId!;
    adminToken = reg.accessToken;
    expect(reg.role).toBe('ORGANIZATION_ADMIN');

    const loginRes = await api.post('/auth/organization/login', {
      email: orgAdmin.email,
      password: orgAdmin.password,
    });
    expect(loginRes.status()).toBe(200);
    adminToken = ((await loginRes.json()) as { accessToken: string }).accessToken;

    const patchRes = await api.patch(
      `/organizations/${organizationId}`,
      {
        description: 'Automated E2E technical hiring workspace',
        website: 'https://example.test',
      },
      adminToken,
    );
    expect(patchRes.status()).toBe(200);
    const updated = (await patchRes.json()) as { description: string };
    expect(updated.description).toBe('Automated E2E technical hiring workspace');
  });

  test('2. invites recruiter, verifies membership management, and enforces RBAC boundaries', async ({
    api,
  }) => {
    await seedSyntheticUser(prisma, recruiter);
    const recReg = await api.login(recruiter.email, recruiter.password);
    recruiterToken = recReg.accessToken;

    // Admin cannot invite SUPER_ADMIN
    const escInvite = await api.post(
      `/organizations/${organizationId}/invitations`,
      { email: `esc-${runId}@example.test`, role: 'SUPER_ADMIN' },
      adminToken,
    );
    expect([400, 403]).toContain(escInvite.status());

    // Invite recruiter (NODE_ENV=test returns devToken)
    const invRes = await api.post(
      `/organizations/${organizationId}/invitations`,
      { email: recruiter.email, role: 'RECRUITER' },
      adminToken,
    );
    expect(invRes.status()).toBe(201);
    const invBody = (await invRes.json()) as { devToken?: string };
    expect(invBody.devToken).toBeTruthy();

    const acceptRes = await api.post(
      '/invitations/accept',
      { token: invBody.devToken },
      recruiterToken,
    );
    expect(acceptRes.status()).toBe(200);
    recruiterMemberId = ((await acceptRes.json()) as { id: string }).id;

    // List members and record adminMemberId
    const membersRes = await api.get(`/organizations/${organizationId}/members`, adminToken);
    expect(membersRes.status()).toBe(200);
    const members = (await membersRes.json()) as Array<{ id: string; role: string }>;
    adminMemberId = members.find((m) => m.role === 'ORGANIZATION_ADMIN')!.id;

    // Recruiter CANNOT update org settings or invite members (403)
    const recPatch = await api.patch(
      `/organizations/${organizationId}`,
      { description: 'Unauthorized' },
      recruiterToken,
    );
    expect(recPatch.status()).toBe(403);

    const recInvite = await api.post(
      `/organizations/${organizationId}/invitations`,
      { email: `blocked-${runId}@example.test`, role: 'RECRUITER' },
      recruiterToken,
    );
    expect(recInvite.status()).toBe(403);

    // Suspend recruiter -> immediate 403 on org routes -> reactivate
    const suspendRes = await api.patch(
      `/organizations/${organizationId}/members/${recruiterMemberId}`,
      { status: 'SUSPENDED' },
      adminToken,
    );
    expect(suspendRes.status()).toBe(200);

    const blockedRead = await api.get(`/organizations/${organizationId}/assessments`, recruiterToken);
    expect(blockedRead.status()).toBe(403);

    const reactivateRes = await api.patch(
      `/organizations/${organizationId}/members/${recruiterMemberId}`,
      { status: 'ACTIVE' },
      adminToken,
    );
    expect(reactivateRes.status()).toBe(200);

    // Cannot remove the last active ORGANIZATION_ADMIN
    const removeLastAdmin = await api.delete(
      `/organizations/${organizationId}/members/${adminMemberId}`,
      adminToken,
    );
    expect([400, 403, 409]).toContain(removeLastAdmin.status());
  });

  test('3. creates/edits question, publishes assessment, and enforces published immutability', async ({
    api,
  }) => {
    const createQ = await api.post(
      `/organizations/${organizationId}/questions`,
      {
        title: 'HTTP Idempotency',
        description: 'Which HTTP method is defined as idempotent?',
        type: 'MCQ_SINGLE',
        difficulty: 'MEDIUM',
        category: 'Web',
        marks: 10,
        options: [
          { text: 'POST', order: 0 },
          { text: 'PUT', order: 1 },
        ],
        answerKey: { correctOptionOrder: 1 },
      },
      recruiterToken,
    );
    expect(createQ.status()).toBe(201);
    questionId = ((await createQ.json()) as { id: string }).id;

    const editQ = await api.patch(
      `/organizations/${organizationId}/questions/${questionId}`,
      { title: 'HTTP Method Idempotency' },
      recruiterToken,
    );
    expect(editQ.status()).toBe(200);

    const createA = await api.post(
      `/organizations/${organizationId}/assessments`,
      {
        title: `Platform API Screen ${runId}`,
        instructions: 'Select the best answer.',
        durationMinutes: 25,
        passingMarks: 6,
        questions: [{ questionId, order: 0 }],
      },
      recruiterToken,
    );
    expect(createA.status()).toBe(201);
    assessmentId = ((await createA.json()) as { id: string }).id;

    const pub = await api.post(
      `/organizations/${organizationId}/assessments/${assessmentId}/publish`,
      undefined,
      recruiterToken,
    );
    expect(pub.status()).toBe(200);

    // Published assessment MUST be immutable against PATCH edits
    const patchPublished = await api.patch(
      `/organizations/${organizationId}/assessments/${assessmentId}`,
      { title: 'Tampered Title' },
      adminToken,
    );
    expect([400, 409]).toContain(patchPublished.status());

    // Question used in published assessment cannot be archived/deleted
    const deleteUsedQ = await api.delete(
      `/organizations/${organizationId}/questions/${questionId}`,
      adminToken,
    );
    expect([400, 409]).toContain(deleteUsedQ.status());
  });

  test('4. invites candidate, reviews & overrides evaluation, checks analytics, and exports CSV', async ({
    api,
  }) => {
    await seedSyntheticUser(prisma, candidate);
    const candReg = await api.login(candidate.email, candidate.password);
    candidateToken = candReg.accessToken;

    const inviteRes = await api.post(
      `/organizations/${organizationId}/assessments/${assessmentId}/invitations`,
      { email: candidate.email, expiresInDays: 7 },
      recruiterToken,
    );
    expect(inviteRes.status()).toBe(201);
    const invId = ((await inviteRes.json()) as { id: string }).id;

    // Candidate accepts, completes, submits, and evaluates
    expect((await api.post(`/invitations/${invId}/accept`, undefined, candidateToken)).status()).toBe(200);
    const startRes = await api.post(
      `/candidate/assessments/${assessmentId}/start`,
      undefined,
      candidateToken,
    );
    attemptId = ((await startRes.json()) as { id: string }).id;

    await api.put(
      `/candidate/attempts/${attemptId}/answers/${questionId}`,
      { answer: { selectedOptionOrder: 0 } }, // incorrect -> 0/10
      candidateToken,
    );
    expect((await api.post(`/candidate/attempts/${attemptId}/submit`, undefined, candidateToken)).status()).toBe(200);
    const evalTrigger = await api.post(`/attempts/${attemptId}/evaluate`, undefined, candidateToken);
    expect(evalTrigger.status()).toBe(200);

    // Recruiter lists evaluations, inspects details, overrides score, and marks reviewed
    const listEvalRes = await api.get(`/organizations/${organizationId}/evaluations`, recruiterToken);
    expect(listEvalRes.status()).toBe(200);
    const evalList = (await listEvalRes.json()) as {
      items: Array<{ id: string; questions: Array<{ id: string }> }>;
    };
    expect(evalList.items.length).toBeGreaterThan(0);
    evaluationId = evalList.items[0].id;
    questionEvalId = evalList.items[0].questions[0].id;

    const overrideRes = await api.patch(
      `/organizations/${organizationId}/evaluations/${evaluationId}/questions/${questionEvalId}`,
      { obtainedMarks: 8, feedback: 'Manual reviewer partial credit.' },
      recruiterToken,
    );
    expect(overrideRes.status()).toBe(200);
    expect(((await overrideRes.json()) as { obtainedMarks: number }).obtainedMarks).toBe(8);

    const reviewRes = await api.post(
      `/organizations/${organizationId}/evaluations/${evaluationId}/review`,
      { reviewNotes: 'Reviewed and approved by recruiter.' },
      recruiterToken,
    );
    expect(reviewRes.status()).toBe(200);

    // Analytics overview returns real persisted counts
    const analyticsRes = await api.get(
      `/organizations/${organizationId}/analytics/overview?days=30`,
      adminToken,
    );
    expect(analyticsRes.status()).toBe(200);
    const analytics = (await analyticsRes.json()) as {
      totalAssessments: number;
      completedAttempts: number;
    };
    expect(analytics.totalAssessments).toBe(1);
    expect(analytics.completedAttempts).toBe(1);

    // CSV export succeeds for org member and fails (403) for candidate
    const csvRes = await api.get(
      `/organizations/${organizationId}/analytics/export/evaluations.csv`,
      recruiterToken,
    );
    expect(csvRes.status()).toBe(200);
    expect(csvRes.headers()['content-type']).toContain('text/csv');
    const csvBody = await csvRes.text();
    expect(csvBody).toContain(candidate.email);

    const candCsv = await api.get(
      `/organizations/${organizationId}/analytics/export/evaluations.csv`,
      candidateToken,
    );
    expect(candCsv.status()).toBe(403);
  });

  test('5. signs org admin in via /organization/login and loads organization dashboard', async ({
    page,
  }) => {
    await loginViaUi(page, orgAdmin.email, orgAdmin.password, '/organization/login');
    await page.waitForURL(/\/organizations|\/$/, { timeout: 15_000 });
    await page.goto(`/organizations/${organizationId}`);
    await expect(page.getByText(/assessment|member|analytics/i).first()).toBeVisible();
  });
});
