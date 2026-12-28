import type { PrismaClient } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { expect, loginViaUi, test } from './fixtures/auth';
import { cleanupByRunId, createE2ePrismaClient } from './fixtures/database';
import {
  createRunId,
  createSyntheticOrganization,
  createSyntheticPassword,
  createSyntheticUser,
  getSyntheticPdfFixturePath,
} from './fixtures/test-data';

function sha256Hex(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

test.describe.serial('Stage 17.2 — Candidate End-to-End Workflows', () => {
  const runId = createRunId();
  const candidate = createSyntheticUser(runId, 'cand');
  const otherCandidate = createSyntheticUser(runId, 'other-cand');
  const orgAdmin = createSyntheticUser(runId, 'org-admin');
  const org = createSyntheticOrganization(runId, 'cand-flow');
  const newPassword = createSyntheticPassword();

  let prisma: PrismaClient;
  let candidateToken = '';
  let candidateUserId = '';
  let otherCandidateToken = '';
  let orgAdminToken = '';
  let organizationId = '';
  let assessmentId = '';
  let codingAssessmentId = '';
  let mcqQuestionId = '';
  let codingQuestionId = '';
  let invitationId = '';
  let codingInvitationId = '';
  let attemptId = '';
  let codingAttemptId = '';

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

  test('1. registers candidate, verifies email via single-use token, and blocks replay', async ({
    api,
  }) => {
    const reg = await api.registerCandidate(candidate);
    candidateToken = reg.accessToken;
    candidateUserId = reg.userId;
    expect(reg.role).toBe('CANDIDATE');

    const meBefore = await api.get('/auth/me', candidateToken);
    expect(meBefore.ok()).toBeTruthy();
    const meBeforeBody = (await meBefore.json()) as { emailVerified: boolean };
    expect(meBeforeBody.emailVerified).toBe(false);

    // Issue a synthetic single-use verification token hash directly in disposable test DB
    const rawVerifyToken = randomBytes(32).toString('base64url');
    await prisma.emailVerificationToken.create({
      data: {
        userId: candidateUserId,
        tokenHash: sha256Hex(rawVerifyToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const verifyRes = await api.post('/auth/verify-email', { token: rawVerifyToken });
    expect(verifyRes.status()).toBe(200);

    const meAfter = await api.get('/auth/me', candidateToken);
    const meAfterBody = (await meAfter.json()) as { emailVerified: boolean };
    expect(meAfterBody.emailVerified).toBe(true);

    // Replaying the same single-use token must fail
    const replayRes = await api.post('/auth/verify-email', { token: rawVerifyToken });
    expect(replayRes.status()).toBe(400);

    // Register a second candidate for IDOR / unauthorized-access checks
    const other = await api.registerCandidate(otherCandidate);
    otherCandidateToken = other.accessToken;
  });

  test('2. supports login, logout, and password reset revoking prior refresh sessions', async ({
    api,
    e2eUrls,
  }) => {
    const loginRes = await api.post('/auth/login', {
      email: candidate.email,
      password: candidate.password,
    });
    expect(loginRes.status()).toBe(200);

    // Logout clears cookie and revokes session
    const logoutRes = await api.post('/auth/logout', undefined, undefined, {
      Origin: e2eUrls.baseUrl,
    });
    expect(logoutRes.status()).toBe(200);

    // Anti-enumeration forgot-password response
    const forgotKnown = await api.post('/auth/forgot-password', { email: candidate.email });
    const forgotUnknown = await api.post('/auth/forgot-password', {
      email: `unknown-${runId}@example.test`,
    });
    expect(forgotKnown.status()).toBe(200);
    expect(forgotUnknown.status()).toBe(200);
    expect(await forgotKnown.json()).toEqual(await forgotUnknown.json());

    // Log in again so there is an active refresh token before reset
    const preResetLogin = await api.post('/auth/login', {
      email: candidate.email,
      password: candidate.password,
    });
    expect(preResetLogin.status()).toBe(200);

    const activeBefore = await prisma.refreshToken.count({
      where: { userId: candidateUserId, revokedAt: null },
    });
    expect(activeBefore).toBeGreaterThan(0);

    // Complete password reset using a synthetic hashed token in disposable test DB
    const rawResetToken = randomBytes(32).toString('base64url');
    await prisma.passwordResetToken.create({
      data: {
        userId: candidateUserId,
        tokenHash: sha256Hex(rawResetToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    const resetRes = await api.post('/auth/reset-password', {
      token: rawResetToken,
      newPassword,
    });
    expect(resetRes.status()).toBe(200);

    // All prior refresh sessions must be revoked immediately after password reset
    const activeAfter = await prisma.refreshToken.count({
      where: { userId: candidateUserId, revokedAt: null },
    });
    expect(activeAfter).toBe(0);

    // Old password must fail; new password must succeed
    const oldPw = await api.post('/auth/login', {
      email: candidate.email,
      password: candidate.password,
    });
    expect(oldPw.status()).toBe(401);

    const newSession = await api.login(candidate.email, newPassword);
    candidateToken = newSession.accessToken;
    expect(candidateToken).toBeTruthy();

    // Replay reset token must fail
    const resetReplay = await api.post('/auth/reset-password', {
      token: rawResetToken,
      newPassword: createSyntheticPassword(),
    });
    expect(resetReplay.status()).toBe(400);
  });

  test('3. updates candidate profile and handles synthetic PDF upload, dedup, authorized download, and delete', async ({
    api,
    request,
    e2eUrls,
  }) => {
    const patchRes = await api.patch(
      '/candidates/me',
      {
        headline: 'Full Stack Engineer (E2E)',
        bio: 'Synthetic candidate profile for automated testing.',
        location: 'Remote',
        skills: ['TypeScript', 'PostgreSQL', 'Next.js'],
      },
      candidateToken,
    );
    expect(patchRes.status()).toBe(200);
    const profile = (await patchRes.json()) as { headline: string; skills: string[] };
    expect(profile.headline).toBe('Full Stack Engineer (E2E)');
    expect(profile.skills).toContain('TypeScript');

    // Upload harmless synthetic PDF fixture via multipart/form-data
    const pdfBuffer = fs.readFileSync(getSyntheticPdfFixturePath());
    const uploadRes = await request.post(`${e2eUrls.apiUrl}/candidates/me/resume`, {
      headers: { Authorization: `Bearer ${candidateToken}` },
      multipart: {
        file: {
          name: 'synthetic-resume.pdf',
          mimeType: 'application/pdf',
          buffer: pdfBuffer,
        },
      },
    });
    expect(uploadRes.status()).toBe(201);
    const uploaded = (await uploadRes.json()) as {
      deduplicated: boolean;
      file: { id: string; safeFileName: string; contentType: string };
    };
    expect(uploaded.deduplicated).toBe(false);
    expect(uploaded.file.contentType).toBe('application/pdf');

    // Uploading identical bytes reuses existing active clean record (SHA-256 dedup)
    const dupRes = await request.post(`${e2eUrls.apiUrl}/candidates/me/resume`, {
      headers: { Authorization: `Bearer ${candidateToken}` },
      multipart: {
        file: {
          name: 'synthetic-resume-copy.pdf',
          mimeType: 'application/pdf',
          buffer: pdfBuffer,
        },
      },
    });
    expect(dupRes.status()).toBe(201);
    const dup = (await dupRes.json()) as { deduplicated: boolean; file: { id: string } };
    expect(dup.deduplicated).toBe(true);
    expect(dup.file.id).toBe(uploaded.file.id);

    // Status endpoint exposes safe metadata only (no internal objectKey)
    const statusRes = await api.get('/candidates/me/resume/status', candidateToken);
    expect(statusRes.status()).toBe(200);
    const statusText = await statusRes.text();
    expect(statusText).not.toContain('objectKey');

    // Authorized owner download returns private PDF with attachment & nosniff headers
    const dlRes = await api.get('/candidates/me/resume/download', candidateToken);
    expect(dlRes.status()).toBe(200);
    expect(dlRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(dlRes.headers()['content-disposition']).toContain('attachment');

    // Unauthorized access without token returns 401
    const unauthDl = await api.get('/candidates/me/resume/download');
    expect(unauthDl.status()).toBe(401);

    // Delete removes reference and object
    const delRes = await api.delete('/candidates/me/resume', candidateToken);
    expect(delRes.status()).toBe(200);

    const dlAfterDelete = await api.get('/candidates/me/resume/download', candidateToken);
    expect(dlAfterDelete.status()).toBe(404);
  });

  test('4. completes invited MCQ assessment end-to-end with autosave, timer, idempotent submit, and evaluation', async ({
    api,
  }) => {
    // Seed an organization, questions, and two published assessments (MCQ + Coding)
    const orgReg = await api.registerOrganization({
      organizationName: org.name,
      name: orgAdmin.name,
      email: orgAdmin.email,
      password: orgAdmin.password,
      acceptTerms: true,
    });
    orgAdminToken = orgReg.accessToken;
    organizationId = orgReg.organizationId!;

    const mcqRes = await api.post(
      `/organizations/${organizationId}/questions`,
      {
        title: 'Binary search complexity',
        description: 'What is the time complexity of binary search on a sorted array?',
        type: 'MCQ_SINGLE',
        difficulty: 'EASY',
        category: 'Algorithms',
        marks: 10,
        explanation: 'SECRET_EXPLANATION_NEVER_LEAK',
        options: [
          { text: 'O(n)', order: 0 },
          { text: 'O(log n)', order: 1 },
        ],
        answerKey: { correctOptionOrder: 1 },
      },
      orgAdminToken,
    );
    expect(mcqRes.status()).toBe(201);
    mcqQuestionId = ((await mcqRes.json()) as { id: string }).id;

    const codingRes = await api.post(
      `/organizations/${organizationId}/questions`,
      {
        title: 'Sum two numbers',
        description: 'Read two integers and print their sum.',
        type: 'CODING',
        difficulty: 'EASY',
        category: 'Coding',
        marks: 10,
        codingConfig: {
          supportedLanguages: ['javascript'],
          starterCode: { javascript: 'console.log(0);' },
        },
        testCases: [
          { input: '2 3', expectedOutput: '5', isHidden: false, order: 0 },
          { input: 'HIDDEN_IN_99', expectedOutput: 'HIDDEN_OUT_198', isHidden: true, order: 1 },
        ],
      },
      orgAdminToken,
    );
    expect(codingRes.status()).toBe(201);
    codingQuestionId = ((await codingRes.json()) as { id: string }).id;

    const createMcqAssess = await api.post(
      `/organizations/${organizationId}/assessments`,
      {
        title: `MCQ Screen ${runId}`,
        instructions: 'Answer all questions within the server timer.',
        durationMinutes: 30,
        passingMarks: 6,
        questions: [{ questionId: mcqQuestionId, order: 0 }],
      },
      orgAdminToken,
    );
    expect(createMcqAssess.status()).toBe(201);
    assessmentId = ((await createMcqAssess.json()) as { id: string }).id;

    const pubMcq = await api.post(
      `/organizations/${organizationId}/assessments/${assessmentId}/publish`,
      undefined,
      orgAdminToken,
    );
    expect(pubMcq.status()).toBe(200);

    const createCodingAssess = await api.post(
      `/organizations/${organizationId}/assessments`,
      {
        title: `Coding Screen ${runId}`,
        instructions: 'Solve the coding task.',
        durationMinutes: 30,
        passingMarks: 5,
        questions: [{ questionId: codingQuestionId, order: 0 }],
      },
      orgAdminToken,
    );
    expect(createCodingAssess.status()).toBe(201);
    codingAssessmentId = ((await createCodingAssess.json()) as { id: string }).id;

    const pubCoding = await api.post(
      `/organizations/${organizationId}/assessments/${codingAssessmentId}/publish`,
      undefined,
      orgAdminToken,
    );
    expect(pubCoding.status()).toBe(200);

    // Invite candidate to both assessments
    const inv1 = await api.post(
      `/organizations/${organizationId}/assessments/${assessmentId}/invitations`,
      { email: candidate.email, expiresInDays: 7 },
      orgAdminToken,
    );
    expect(inv1.status()).toBe(201);
    invitationId = ((await inv1.json()) as { id: string }).id;

    const inv2 = await api.post(
      `/organizations/${organizationId}/assessments/${codingAssessmentId}/invitations`,
      { email: candidate.email, expiresInDays: 7 },
      orgAdminToken,
    );
    expect(inv2.status()).toBe(201);
    codingInvitationId = ((await inv2.json()) as { id: string }).id;

    // Candidate accepts invitation
    const accept1 = await api.post(`/invitations/${invitationId}/accept`, undefined, candidateToken);
    expect(accept1.status()).toBe(200);

    // Unrelated candidate cannot accept another candidate's invitation
    const acceptWrong = await api.post(
      `/invitations/${codingInvitationId}/accept`,
      undefined,
      otherCandidateToken,
    );
    expect([403, 404]).toContain(acceptWrong.status());

    // Read instructions & start MCQ attempt
    const instRes = await api.get(
      `/candidate/assessments/${assessmentId}/instructions`,
      candidateToken,
    );
    expect(instRes.status()).toBe(200);

    const startRes = await api.post(
      `/candidate/assessments/${assessmentId}/start`,
      undefined,
      candidateToken,
    );
    expect(startRes.status()).toBe(201);
    const attempt = (await startRes.json()) as { id: string; remainingSeconds: number };
    attemptId = attempt.id;
    expect(attempt.remainingSeconds).toBeGreaterThan(0);

    // Sanitized questions must NEVER expose answerKey or explanation
    const qRes = await api.get(`/candidate/attempts/${attemptId}/questions`, candidateToken);
    expect(qRes.status()).toBe(200);
    const qText = await qRes.text();
    expect(qText).not.toContain('correctOptionOrder');
    expect(qText).not.toContain('SECRET_EXPLANATION_NEVER_LEAK');

    // IDOR check: another candidate cannot read or submit this attempt
    const idorRes = await api.get(`/candidate/attempts/${attemptId}`, otherCandidateToken);
    expect(idorRes.status()).toBe(403);

    // Autosave answer + verify optimistic concurrency stale write returns 409
    const save1 = await api.put(
      `/candidate/attempts/${attemptId}/answers/${mcqQuestionId}`,
      { answer: { selectedOptionOrder: 1 } },
      candidateToken,
    );
    expect(save1.status()).toBe(200);
    const saved1 = (await save1.json()) as { clientVersion: number };

    const staleSave = await api.put(
      `/candidate/attempts/${attemptId}/answers/${mcqQuestionId}`,
      { answer: { selectedOptionOrder: 0 }, clientVersion: saved1.clientVersion - 1 },
      candidateToken,
    );
    expect([400, 409]).toContain(staleSave.status());

    // Server-authoritative timer status
    const statusRes = await api.get(`/candidate/attempts/${attemptId}/status`, candidateToken);
    expect(statusRes.status()).toBe(200);
    const statusBody = (await statusRes.json()) as { status: string; remainingSeconds: number };
    expect(statusBody.status).toBe('IN_PROGRESS');
    expect(statusBody.remainingSeconds).toBeGreaterThan(0);

    // Submit idempotently twice
    const submit1 = await api.post(`/candidate/attempts/${attemptId}/submit`, undefined, candidateToken);
    expect(submit1.status()).toBe(200);
    const submit2 = await api.post(`/candidate/attempts/${attemptId}/submit`, undefined, candidateToken);
    expect(submit2.status()).toBe(200);
    expect(((await submit2.json()) as { status: string }).status).toBe('SUBMITTED');

    // Trigger evaluation & verify deterministic full score
    const evalTrigger = await api.post(`/attempts/${attemptId}/evaluate`, undefined, candidateToken);
    expect(evalTrigger.status()).toBe(200);
    const evalBody = (await evalTrigger.json()) as {
      status: string;
      obtainedMarks: number;
      passed: boolean;
    };
    expect(evalBody.status).toBe('COMPLETED');
    expect(evalBody.obtainedMarks).toBe(10);
    expect(evalBody.passed).toBe(true);

    // Candidate results list includes completed evaluation
    const resultsRes = await api.get('/candidates/me/results', candidateToken);
    expect(resultsRes.status()).toBe(200);
    const resultsBody = (await resultsRes.json()) as Array<{ attemptId: string }>;
    expect(resultsBody.some((r) => r.attemptId === attemptId)).toBe(true);
  });

  test('5. enforces BLOCKED status on coding assessment when Judge0 is unconfigured and rejects post-expiry writes', async ({
    api,
  }) => {
    const accept2 = await api.post(
      `/invitations/${codingInvitationId}/accept`,
      undefined,
      candidateToken,
    );
    expect(accept2.status()).toBe(200);

    const startRes = await api.post(
      `/candidate/assessments/${codingAssessmentId}/start`,
      undefined,
      candidateToken,
    );
    expect(startRes.status()).toBe(201);
    codingAttemptId = ((await startRes.json()) as { id: string }).id;

    // Hidden test cases must NOT appear in candidate questions
    const qRes = await api.get(`/candidate/attempts/${codingAttemptId}/questions`, candidateToken);
    expect(qRes.status()).toBe(200);
    const qText = await qRes.text();
    expect(qText).not.toContain('HIDDEN_IN_99');
    expect(qText).not.toContain('HIDDEN_OUT_198');

    // Save coding answer & submit
    const saveCode = await api.put(
      `/candidate/attempts/${codingAttemptId}/answers/${codingQuestionId}`,
      { answer: { language: 'javascript', code: 'console.log(5);' } },
      candidateToken,
    );
    expect(saveCode.status()).toBe(200);

    const submitRes = await api.post(
      `/candidate/attempts/${codingAttemptId}/submit`,
      undefined,
      candidateToken,
    );
    expect(submitRes.status()).toBe(200);

    // Judge0 is unconfigured -> evaluation MUST be BLOCKED with zero hidden test leakage
    const evalRes = await api.post(
      `/attempts/${codingAttemptId}/evaluate`,
      undefined,
      candidateToken,
    );
    expect(evalRes.status()).toBe(200);
    const evalText = await evalRes.text();
    expect(evalText).not.toContain('HIDDEN_IN_99');
    expect(evalText).not.toContain('HIDDEN_OUT_198');
    const evalJson = JSON.parse(evalText) as { status: string; passed: boolean | null };
    expect(evalJson.status).toBe('BLOCKED');
    expect(evalJson.passed).toBeNull();

    // Server-side expiry test: force expiresAt into the past in disposable test DB
    await prisma.assessmentAttempt.update({
      where: { id: codingAttemptId },
      data: {
        status: 'IN_PROGRESS',
        submittedAt: null,
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    const afterExpiry = await api.put(
      `/candidate/attempts/${codingAttemptId}/answers/${codingQuestionId}`,
      { answer: { language: 'javascript', code: 'console.log(999);' } },
      candidateToken,
    );
    expect(afterExpiry.status()).toBe(400);
  });

  test('6. signs candidate in via browser UI and navigates candidate dashboard', async ({ page }) => {
    await loginViaUi(page, candidate.email, newPassword, '/login');
    await page.waitForURL(/\/candidate|\/$/, { timeout: 15_000 });
    await page.goto('/candidate/dashboard');
    await expect(page.getByText(/dashboard|assessment/i).first()).toBeVisible();
  });
});
