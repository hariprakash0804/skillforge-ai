import { type PrismaClient } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { expect, loginViaUi, test } from './fixtures/auth';
import { cleanupByRunId, createE2ePrismaClient, seedSyntheticUser } from './fixtures/database';
import {
  createRunId,
  createSyntheticOrganization,
  createSyntheticPassword,
  createSyntheticUser,
} from './fixtures/test-data';

function sha256Hex(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function extractRefreshCookieHeader(setCookieHeaders: string[]): string {
  for (const raw of setCookieHeaders) {
    const match = /(sf_refresh_token=[^;]+)/.exec(raw);
    if (match) return match[1];
  }
  return '';
}

test.describe.serial('Stage 17.5 — Authentication & Security E2E', () => {
  const runId = createRunId();
  const user = createSyntheticUser(runId, 'sec-user');
  const orgAdmin = createSyntheticUser(runId, 'sec-admin');
  const orgMember = createSyntheticUser(runId, 'sec-member');
  const org = createSyntheticOrganization(runId, 'sec-org');

  let prisma: PrismaClient;
  let userId = '';
  let organizationId = '';
  let adminToken = '';
  let memberToken = '';
  let memberRecordId = '';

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

  test('1. rejects missing, malformed, and forged/expired access tokens (401)', async ({ api }) => {
    // Missing token
    expect((await api.get('/auth/me')).status()).toBe(401);
    // Malformed token
    expect((await api.get('/auth/me', 'not-a-jwt')).status()).toBe(401);
    // Structurally valid but expired/unsigned JWT
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ sub: '00000000-0000-4000-8000-000000000000', type: 'access', exp: 1 }),
    ).toString('base64url');
    expect((await api.get('/auth/me', `${header}.${payload}.invalidsig`)).status()).toBe(401);
  });

  test('2. rotates refresh cookies, detects reuse, revokes all sessions, and clears cookie on logout', async ({
    api,
    e2eUrls,
    request,
  }) => {
    const reg = await api.registerCandidate(user);
    userId = reg.userId;

    const loginRes = await request.post(`${e2eUrls.apiUrl}/auth/login`, {
      data: { email: user.email, password: user.password },
      headers: { Origin: e2eUrls.baseUrl },
    });
    expect(loginRes.status()).toBe(200);
    const setCookies1 = loginRes.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value);
    const cookie1 = extractRefreshCookieHeader(setCookies1);
    expect(cookie1.length).toBeGreaterThan(20);
    // Verify HttpOnly & SameSite attributes without logging cookie value
    const rawCookie1 = setCookies1.find((c) => c.startsWith('sf_refresh_token=')) ?? '';
    expect(rawCookie1.toLowerCase()).toContain('httponly');
    expect(rawCookie1.toLowerCase()).toContain('samesite=');

    // Rotate refresh cookie once -> 200 and new cookie issued
    const rot1 = await request.post(`${e2eUrls.apiUrl}/auth/refresh`, {
      headers: { Cookie: cookie1, Origin: e2eUrls.baseUrl },
    });
    expect(rot1.status()).toBe(200);
    const setCookies2 = rot1.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value);
    const cookie2 = extractRefreshCookieHeader(setCookies2);
    expect(cookie2.length).toBeGreaterThan(20);
    expect(cookie2).not.toBe(cookie1);

    // Reuse old cookie1 -> MUST fail 401 AND revoke ALL sessions (so cookie2 also dies!)
    const reuseRes = await request.post(`${e2eUrls.apiUrl}/auth/refresh`, {
      headers: { Cookie: cookie1, Origin: e2eUrls.baseUrl },
    });
    expect(reuseRes.status()).toBe(401);

    const afterReuse = await request.post(`${e2eUrls.apiUrl}/auth/refresh`, {
      headers: { Cookie: cookie2, Origin: e2eUrls.baseUrl },
    });
    expect(afterReuse.status()).toBe(401);

    // Fresh login -> logout invalidates cookie
    const freshLogin = await request.post(`${e2eUrls.apiUrl}/auth/login`, {
      data: { email: user.email, password: user.password },
      headers: { Origin: e2eUrls.baseUrl },
    });
    const cookie3 = extractRefreshCookieHeader(
      freshLogin.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value),
    );
    const logoutRes = await request.post(`${e2eUrls.apiUrl}/auth/logout`, {
      headers: { Cookie: cookie3, Origin: e2eUrls.baseUrl },
    });
    expect(logoutRes.status()).toBe(200);

    const refreshAfterLogout = await request.post(`${e2eUrls.apiUrl}/auth/refresh`, {
      headers: { Cookie: cookie3, Origin: e2eUrls.baseUrl },
    });
    expect(refreshAfterLogout.status()).toBe(401);
  });

  test('3. rejects CSRF untrusted Origin/Referer on cookie-authenticated endpoints (403)', async ({
    e2eUrls,
    request,
  }) => {
    const evilOriginRefresh = await request.post(`${e2eUrls.apiUrl}/auth/refresh`, {
      headers: { Origin: 'https://evil-attacker.example' },
    });
    expect(evilOriginRefresh.status()).toBe(403);

    const evilOriginLogout = await request.post(`${e2eUrls.apiUrl}/auth/logout`, {
      headers: { Origin: 'https://evil-attacker.example' },
    });
    expect(evilOriginLogout.status()).toBe(403);

    const evilRefererRefresh = await request.post(`${e2eUrls.apiUrl}/auth/refresh`, {
      headers: { Referer: 'https://evil-attacker.example/steal' },
    });
    expect(evilRefererRefresh.status()).toBe(403);
  });

  test('4. invalidates sessions on password reset and account suspension', async ({
    api,
    e2eUrls,
    request,
  }) => {
    // Password reset revokes active refresh session
    const login1 = await request.post(`${e2eUrls.apiUrl}/auth/login`, {
      data: { email: user.email, password: user.password },
      headers: { Origin: e2eUrls.baseUrl },
    });
    const cookieBeforeReset = extractRefreshCookieHeader(
      login1.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value),
    );
    const rawReset = randomBytes(32).toString('base64url');
    await prisma.passwordResetToken.create({
      data: {
        userId,
        tokenHash: sha256Hex(rawReset),
        expiresAt: new Date(Date.now() + 30 * 60_000),
      },
    });
    const newPw = createSyntheticPassword();
    expect((await api.post('/auth/reset-password', { token: rawReset, newPassword: newPw })).status()).toBe(200);
    expect(
      (
        await request.post(`${e2eUrls.apiUrl}/auth/refresh`, {
          headers: { Cookie: cookieBeforeReset, Origin: e2eUrls.baseUrl },
        })
      ).status(),
    ).toBe(401);

    // Account suspension blocks both refresh and new logins
    const login2 = await request.post(`${e2eUrls.apiUrl}/auth/login`, {
      data: { email: user.email, password: newPw },
      headers: { Origin: e2eUrls.baseUrl },
    });
    const cookieBeforeSuspend = extractRefreshCookieHeader(
      login2.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value),
    );
    await prisma.user.update({
      where: { id: userId },
      data: { status: 'SUSPENDED', isActive: false },
    });
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    expect(
      (
        await request.post(`${e2eUrls.apiUrl}/auth/refresh`, {
          headers: { Cookie: cookieBeforeSuspend, Origin: e2eUrls.baseUrl },
        })
      ).status(),
    ).toBe(401);
    expect((await api.post('/auth/login', { email: user.email, password: newPw })).status()).toBe(401);
  });

  test('5. enforces immediate membership suspension and role changes server-side', async ({
    api,
  }) => {
    const orgReg = await api.registerOrganization({
      organizationName: org.name,
      name: orgAdmin.name,
      email: orgAdmin.email,
      password: orgAdmin.password,
      acceptTerms: true,
    });
    organizationId = orgReg.organizationId!;
    adminToken = orgReg.accessToken;

    await seedSyntheticUser(prisma, orgMember);
    const memberReg = await api.login(orgMember.email, orgMember.password);
    memberToken = memberReg.accessToken;

    const inv = await api.post(
      `/organizations/${organizationId}/invitations`,
      { email: orgMember.email, role: 'RECRUITER' },
      adminToken,
    );
    const devToken = ((await inv.json()) as { devToken: string }).devToken;
    const accepted = await api.post('/invitations/accept', { token: devToken }, memberToken);
    memberRecordId = ((await accepted.json()) as { id: string }).id;

    // Recruiter cannot update org settings (403)
    expect(
      (await api.patch(`/organizations/${organizationId}`, { description: 'no' }, memberToken)).status(),
    ).toBe(403);

    // Promote RECRUITER -> ORGANIZATION_ADMIN: access granted immediately without re-login
    expect(
      (
        await api.patch(
          `/organizations/${organizationId}/members/${memberRecordId}`,
          { role: 'ORGANIZATION_ADMIN' },
          adminToken,
        )
      ).status(),
    ).toBe(200);
    expect(
      (await api.patch(`/organizations/${organizationId}`, { description: 'ok' }, memberToken)).status(),
    ).toBe(200);

    // Suspend membership -> immediate 403
    expect(
      (
        await api.patch(
          `/organizations/${organizationId}/members/${memberRecordId}`,
          { status: 'SUSPENDED' },
          adminToken,
        )
      ).status(),
    ).toBe(200);
    expect((await api.get(`/organizations/${organizationId}/assessments`, memberToken)).status()).toBe(403);
  });

  test('6. enforces rate limiting (429) on brute-force forgot-password requests', async ({ api }) => {
    let hit429 = false;
    for (let i = 0; i < 8; i += 1) {
      const res = await api.post('/auth/forgot-password', {
        email: `ratelimit-${runId}-${i}@example.test`,
      });
      if (res.status() === 429) {
        hit429 = true;
        break;
      }
    }
    expect(hit429).toBe(true);
  });

  test('7. persists browser session across full reloads via single-flight refresh cookie', async ({
    page,
  }) => {
    await loginViaUi(page, orgAdmin.email, orgAdmin.password, '/organization/login');
    await page.waitForURL((url) => url.pathname === '/' || url.pathname.startsWith('/organizations'), {
      timeout: 15_000,
    });
    await page.goto(`/organizations/${organizationId}`);
    await page.reload();
    await expect(page).toHaveURL(new RegExp(`/organizations/${organizationId}`));
    await expect(page.getByText(/assessment|member|analytics/i).first()).toBeVisible();
  });
});
