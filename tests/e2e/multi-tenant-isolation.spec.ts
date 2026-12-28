import type { PrismaClient } from '@prisma/client';
import fs from 'node:fs';
import { expect, loginViaUi, test } from './fixtures/auth';
import { cleanupByRunId, createE2ePrismaClient, seedSyntheticUser } from './fixtures/database';
import {
  createRunId,
  createSyntheticOrganization,
  createSyntheticUser,
  getSyntheticPdfFixturePath,
} from './fixtures/test-data';

test.describe.serial('Stage 17.6 — Multi-Tenant Isolation E2E', () => {
  const runId = createRunId();

  const orgA = createSyntheticOrganization(runId, 'tenant-a');
  const adminA = createSyntheticUser(runId, 'admin-a');
  const recA = createSyntheticUser(runId, 'rec-a');
  const candA = createSyntheticUser(runId, 'cand-a');

  const orgB = createSyntheticOrganization(runId, 'tenant-b');
  const adminB = createSyntheticUser(runId, 'admin-b');
  const recB = createSyntheticUser(runId, 'rec-b');
  const candB = createSyntheticUser(runId, 'cand-b');

  let prisma: PrismaClient;
  let orgAId = '';
  let orgBId = '';
  let adminAToken = '';
  let recAToken = '';
  let candAToken = '';
  let adminBToken = '';
  let recBToken = '';
  let candBToken = '';
  let candBId = '';
  let recBMemberId = '';
  let questionBId = '';
  let assessmentBId = '';
  let attemptBId = '';
  let evaluationBId = '';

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

  test('1. provisions two isolated organizations (Org A & Org B) with admin, recruiter, and candidate each', async ({
    api,
    request,
    e2eUrls,
  }) => {
    const aReg = await api.registerOrganization({
      organizationName: orgA.name,
      name: adminA.name,
      email: adminA.email,
      password: adminA.password,
      acceptTerms: true,
    });
    orgAId = aReg.organizationId!;
    adminAToken = aReg.accessToken;

    const bReg = await api.registerOrganization({
      organizationName: orgB.name,
      name: adminB.name,
      email: adminB.email,
      password: adminB.password,
      acceptTerms: true,
    });
    orgBId = bReg.organizationId!;
    adminBToken = bReg.accessToken;

    await seedSyntheticUser(prisma, recA);
    await seedSyntheticUser(prisma, recB);
    await seedSyntheticUser(prisma, candA);
    await seedSyntheticUser(prisma, candB);

    recAToken = (await api.login(recA.email, recA.password)).accessToken;
    recBToken = (await api.login(recB.email, recB.password)).accessToken;
    candAToken = (await api.login(candA.email, candA.password)).accessToken;
    const candBReg = await api.login(candB.email, candB.password);
    candBToken = candBReg.accessToken;
    candBId = candBReg.userId;

    // Invite & accept recruiters
    const invA = await api.post(
      `/organizations/${orgAId}/invitations`,
      { email: recA.email, role: 'RECRUITER' },
      adminAToken,
    );
    await api.post(
      '/invitations/accept',
      { token: ((await invA.json()) as { devToken: string }).devToken },
      recAToken,
    );

    const invB = await api.post(
      `/organizations/${orgBId}/invitations`,
      { email: recB.email, role: 'RECRUITER' },
      adminBToken,
    );
    const acceptB = await api.post(
      '/invitations/accept',
      { token: ((await invB.json()) as { devToken: string }).devToken },
      recBToken,
    );
    recBMemberId = ((await acceptB.json()) as { id: string }).id;

    // Candidate B uploads a private synthetic resume
    const pdfBuffer = fs.readFileSync(getSyntheticPdfFixturePath());
    const uploadB = await request.post(`${e2eUrls.apiUrl}/candidates/me/resume`, {
      headers: { Authorization: `Bearer ${candBToken}` },
      multipart: {
        file: {
          name: 'cand-b-resume.pdf',
          mimeType: 'application/pdf',
          buffer: pdfBuffer,
        },
      },
    });
    expect(uploadB.status()).toBe(201);

    // Org B creates question, publishes assessment, invites Candidate B, completes & evaluates
    const qRes = await api.post(
      `/organizations/${orgBId}/questions`,
      {
        title: `OrgB Secret Question ${runId}`,
        description: 'Confidential Tenant B item',
        type: 'MCQ_SINGLE',
        difficulty: 'EASY',
        category: 'Isolation',
        marks: 10,
        options: [
          { text: 'No', order: 0 },
          { text: 'Yes', order: 1 },
        ],
        answerKey: { correctOptionOrder: 1 },
      },
      adminBToken,
    );
    questionBId = ((await qRes.json()) as { id: string }).id;

    const aRes = await api.post(
      `/organizations/${orgBId}/assessments`,
      {
        title: `OrgB Assessment ${runId}`,
        instructions: 'Tenant B only',
        durationMinutes: 20,
        passingMarks: 5,
        questions: [{ questionId: questionBId, order: 0 }],
      },
      adminBToken,
    );
    assessmentBId = ((await aRes.json()) as { id: string }).id;
    expect(
      (await api.post(`/organizations/${orgBId}/assessments/${assessmentBId}/publish`, undefined, adminBToken)).status(),
    ).toBe(200);

    const invCandB = await api.post(
      `/organizations/${orgBId}/assessments/${assessmentBId}/invitations`,
      { email: candB.email, expiresInDays: 7 },
      recBToken,
    );
    const invCandBId = ((await invCandB.json()) as { id: string }).id;
    expect((await api.post(`/invitations/${invCandBId}/accept`, undefined, candBToken)).status()).toBe(200);

    const startB = await api.post(`/candidate/assessments/${assessmentBId}/start`, undefined, candBToken);
    attemptBId = ((await startB.json()) as { id: string }).id;
    await api.put(
      `/candidate/attempts/${attemptBId}/answers/${questionBId}`,
      { answer: { selectedOptionOrder: 1 } },
      candBToken,
    );
    await api.post(`/candidate/attempts/${attemptBId}/submit`, undefined, candBToken);
    const evalB = await api.post(`/attempts/${attemptBId}/evaluate`, undefined, candBToken);
    evaluationBId = ((await evalB.json()) as { id: string }).id;

    // Sanity check: Org B recruiter CAN download invited Candidate B's resume
    expect(
      (await api.get(`/organizations/${orgBId}/candidates/${candBId}/resume/download`, recBToken)).status(),
    ).toBe(200);
  });

  test('2. blocks Org A from accessing Org B users, assessments, questions, candidates, evaluations, analytics, CSV, and files', async ({
    api,
  }) => {
    for (const token of [adminAToken, recAToken]) {
      // Direct cross-org routes -> 403
      expect((await api.get(`/organizations/${orgBId}`, token)).status()).toBe(403);
      expect((await api.get(`/organizations/${orgBId}/members`, token)).status()).toBe(403);
      expect((await api.get(`/organizations/${orgBId}/members/${recBMemberId}`, token)).status()).toBe(403);
      expect((await api.get(`/organizations/${orgBId}/questions`, token)).status()).toBe(403);
      expect((await api.get(`/organizations/${orgBId}/assessments`, token)).status()).toBe(403);
      expect((await api.get(`/organizations/${orgBId}/assessments/${assessmentBId}`, token)).status()).toBe(403);
      expect((await api.get(`/organizations/${orgBId}/assessments/${assessmentBId}/invitations`, token)).status()).toBe(403);
      expect((await api.get(`/organizations/${orgBId}/evaluations`, token)).status()).toBe(403);
      expect((await api.get(`/organizations/${orgBId}/evaluations/${evaluationBId}`, token)).status()).toBe(403);
      expect((await api.get(`/organizations/${orgBId}/analytics/overview`, token)).status()).toBe(403);
      expect((await api.get(`/organizations/${orgBId}/analytics/export/evaluations.csv`, token)).status()).toBe(403);
      expect((await api.get(`/organizations/${orgBId}/candidates/${candBId}/resume/download`, token)).status()).toBe(403);

      // ID-tampering attacks: Org A path with Org B resource ID -> 403 or 404
      expect([403, 404]).toContain(
        (await api.get(`/organizations/${orgAId}/questions/${questionBId}`, token)).status(),
      );
      expect([403, 404]).toContain(
        (await api.get(`/organizations/${orgAId}/assessments/${assessmentBId}`, token)).status(),
      );
      expect([403, 404]).toContain(
        (await api.get(`/organizations/${orgAId}/evaluations/${evaluationBId}`, token)).status(),
      );
      expect([403, 404]).toContain(
        (await api.get(`/organizations/${orgAId}/candidates/${candBId}/resume/download`, token)).status(),
      );
      expect([403, 404]).toContain(
        (await api.patch(`/organizations/${orgAId}/members/${recBMemberId}`, { role: 'ORGANIZATION_ADMIN' }, token)).status(),
      );
    }

    // Org A CSV export must NOT contain Candidate B email or Org B assessment
    const csvA = await api.get(`/organizations/${orgAId}/analytics/export/evaluations.csv`, adminAToken);
    expect(csvA.status()).toBe(200);
    const csvText = await csvA.text();
    expect(csvText).not.toContain(candB.email);
    expect(csvText).not.toContain(orgB.name);
  });

  test('3. blocks recruiters from admin endpoints and Candidate A from Candidate B attempts/evaluations', async ({
    api,
  }) => {
    // Recruiters cannot hit Super Admin routes or Org Admin mutation routes
    for (const token of [recAToken, recBToken]) {
      expect((await api.get('/admin/overview', token)).status()).toBe(403);
      expect((await api.get('/admin/users', token)).status()).toBe(403);
      expect((await api.get('/admin/organizations', token)).status()).toBe(403);
    }
    expect((await api.patch(`/organizations/${orgAId}`, { description: 'nope' }, recAToken)).status()).toBe(403);
    expect((await api.delete(`/organizations/${orgAId}`, recAToken)).status()).toBe(403);

    // Candidate A cannot read Candidate B's attempt, questions, status, or evaluation
    expect((await api.get(`/candidate/attempts/${attemptBId}`, candAToken)).status()).toBe(403);
    expect((await api.get(`/candidate/attempts/${attemptBId}/questions`, candAToken)).status()).toBe(403);
    expect((await api.get(`/candidate/attempts/${attemptBId}/status`, candAToken)).status()).toBe(403);
    expect((await api.get(`/attempts/${attemptBId}/evaluation`, candAToken)).status()).toBe(403);
    expect((await api.get(`/evaluations/${evaluationBId}`, candAToken)).status()).toBe(403);
  });

  test('4. prevents Org A admin from viewing Org B workspace via browser UI', async ({ page }) => {
    await loginViaUi(page, adminA.email, adminA.password, '/organization/login');
    await page.waitForURL((url) => url.pathname === '/' || url.pathname.startsWith('/organizations'), {
      timeout: 15_000,
    });
    await page.goto(`/organizations/${orgBId}/assessments`);
    // Org B's assessment title must NEVER appear in the UI for Org A's admin
    await expect(page.getByText(`OrgB Assessment ${runId}`)).not.toBeVisible();
  });
});
