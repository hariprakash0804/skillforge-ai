import { Algorithm, hash as argon2Hash } from '@node-rs/argon2';
import type { PrismaClient } from '@prisma/client';
import { UserRole, UserStatus } from '@prisma/client';
import { expect, loginViaUi, test } from './fixtures/auth';
import { cleanupByRunId, createE2ePrismaClient, seedSyntheticUser } from './fixtures/database';
import {
  createRunId,
  createSyntheticOrganization,
  createSyntheticUser,
} from './fixtures/test-data';

test.describe.serial('Stage 17.4 — Super Admin End-to-End Workflows', () => {
  const runId = createRunId();
  const superAdmin = createSyntheticUser(runId, 'superadmin');
  const orgAdmin = createSyntheticUser(runId, 'org-admin');
  const candidate = createSyntheticUser(runId, 'cand');
  const org = createSyntheticOrganization(runId, 'admin-test');

  let prisma: PrismaClient;
  let superAdminId = '';
  let superAdminToken = '';
  let orgAdminToken = '';
  let candidateToken = '';
  let candidateUserId = '';
  let organizationId = '';

  test.beforeAll(async () => {
    prisma = createE2ePrismaClient();
    await prisma.$connect();

    // Seed synthetic SUPER_ADMIN directly in the disposable E2E DB (never via public register)
    const passwordHash = await argon2Hash(superAdmin.password, {
      algorithm: Algorithm.Argon2id,
      memoryCost: 16384,
      timeCost: 1,
      parallelism: 1,
    });
    const created = await prisma.user.create({
      data: {
        email: superAdmin.email,
        passwordHash,
        firstName: 'E2E',
        lastName: 'SuperAdmin',
        role: UserRole.SUPER_ADMIN,
        status: UserStatus.ACTIVE,
        isVerified: true,
        isActive: true,
      },
    });
    superAdminId = created.id;
  });

  test.afterAll(async () => {
    try {
      await cleanupByRunId(prisma, runId);
    } finally {
      await prisma.$disconnect();
    }
  });

  test('1. enforces strict SUPER_ADMIN authorization across admin APIs', async ({ api }) => {
    const orgReg = await api.registerOrganization({
      organizationName: org.name,
      name: orgAdmin.name,
      email: orgAdmin.email,
      password: orgAdmin.password,
      acceptTerms: true,
    });
    orgAdminToken = orgReg.accessToken;
    organizationId = orgReg.organizationId!;

    await seedSyntheticUser(prisma, candidate);
    const candReg = await api.login(candidate.email, candidate.password);
    candidateToken = candReg.accessToken;
    candidateUserId = candReg.userId;

    const endpoints = [
      '/admin/overview',
      '/admin/monitoring',
      '/admin/organizations',
      '/admin/users',
      '/admin/export/organizations.csv',
    ];

    for (const path of endpoints) {
      expect((await api.get(path)).status()).toBe(401);
      expect((await api.get(path, candidateToken)).status()).toBe(403);
      expect((await api.get(path, orgAdminToken)).status()).toBe(403);
    }
  });

  test('2. logs in as SUPER_ADMIN and monitors overview, queue, AI, Judge0, and health probes', async ({
    api,
  }) => {
    const session = await api.login(superAdmin.email, superAdmin.password);
    superAdminToken = session.accessToken;
    expect(session.role).toBe('SUPER_ADMIN');

    const overviewRes = await api.get('/admin/overview', superAdminToken);
    expect(overviewRes.status()).toBe(200);
    const overview = (await overviewRes.json()) as {
      totalUsers: number;
      totalOrganizations: number;
      aiUsageCount: number;
    };
    expect(overview.totalUsers).toBeGreaterThanOrEqual(3);
    expect(overview.totalOrganizations).toBeGreaterThanOrEqual(1);
    expect(typeof overview.aiUsageCount).toBe('number');

    const monRes = await api.get('/admin/monitoring', superAdminToken);
    expect(monRes.status()).toBe(200);
    const mon = (await monRes.json()) as {
      database: string;
      aiProvider: string;
      judge0Configured: boolean;
      queue: {
        queued: number;
        running: number;
        failed: number;
        deadLetter: number;
        activeLeases: number;
      };
    };
    expect(mon.database).toBe('connected');
    expect(mon.aiProvider).toBe('mock');
    expect(mon.judge0Configured).toBe(false);
    expect(typeof mon.queue.queued).toBe('number');
    expect(typeof mon.queue.activeLeases).toBe('number');

    // Public liveness, readiness, and health probes
    expect((await api.get('/health')).status()).toBe(200);
    expect((await api.get('/health/live')).status()).toBe(200);
    expect((await api.get('/health/ready')).status()).toBe(200);
  });

  test('3. manages organizations, users, suspensions, self-protection, CSV export, and audit logs', async ({
    api,
  }) => {
    // Search organizations
    const orgListRes = await api.get(
      `/admin/organizations?search=${encodeURIComponent(runId)}`,
      superAdminToken,
    );
    expect(orgListRes.status()).toBe(200);
    const orgList = (await orgListRes.json()) as { items: Array<{ id: string }> };
    expect(orgList.items.some((o) => o.id === organizationId)).toBe(true);

    // Archive and reactivate organization
    const archRes = await api.patch(
      `/admin/organizations/${organizationId}/status`,
      { status: 'ARCHIVED' },
      superAdminToken,
    );
    expect(archRes.status()).toBe(200);

    const reactivateOrgRes = await api.patch(
      `/admin/organizations/${organizationId}/status`,
      { status: 'ACTIVE' },
      superAdminToken,
    );
    expect(reactivateOrgRes.status()).toBe(200);

    // Self-suspension protection on own SUPER_ADMIN account
    const selfSuspend = await api.patch(
      `/admin/users/${superAdminId}/status`,
      { status: 'SUSPENDED' },
      superAdminToken,
    );
    expect(selfSuspend.status()).toBe(400);

    // Suspend candidate -> refresh tokens immediately revoked + login denied (401)
    const activeBefore = await prisma.refreshToken.count({
      where: { userId: candidateUserId, revokedAt: null },
    });
    expect(activeBefore).toBeGreaterThan(0);

    const suspendRes = await api.patch(
      `/admin/users/${candidateUserId}/status`,
      { status: 'SUSPENDED' },
      superAdminToken,
    );
    expect(suspendRes.status()).toBe(200);

    const activeAfter = await prisma.refreshToken.count({
      where: { userId: candidateUserId, revokedAt: null },
    });
    expect(activeAfter).toBe(0);

    const deniedLogin = await api.post('/auth/login', {
      email: candidate.email,
      password: candidate.password,
    });
    expect(deniedLogin.status()).toBe(401);

    // Reactivate candidate
    const reactivateUser = await api.patch(
      `/admin/users/${candidateUserId}/status`,
      { status: 'ACTIVE' },
      superAdminToken,
    );
    expect(reactivateUser.status()).toBe(200);

    // CSV export contains synthetic organization
    const csvRes = await api.get('/admin/export/organizations.csv', superAdminToken);
    expect(csvRes.status()).toBe(200);
    expect(csvRes.headers()['content-type']).toContain('text/csv');
    expect(await csvRes.text()).toContain(org.name);

    // Verify audit logs recorded admin actions
    const auditLogs = await prisma.auditLog.findMany({
      where: { actorId: superAdminId },
      select: { action: true },
    });
    const actions = auditLogs.map((l) => l.action);
    expect(actions).toContain('ADMIN_USER_SUSPENDED');
    expect(actions).toContain('ADMIN_USER_ACTIVE');
  });

  test('4. signs SUPER_ADMIN in via UI and navigates admin dashboard, orgs, and users pages', async ({
    page,
  }) => {
    const authResponses: string[] = [];
    page.on('response', (res) => {
      if (res.url().includes('/auth/')) {
        authResponses.push(`${res.request().method()} ${new URL(res.url()).pathname} -> ${res.status()}`);
      }
    });
    page.on('framenavigated', (f) => {
      if (f === page.mainFrame()) {
        authResponses.push(`NAV ${new URL(f.url()).pathname}`);
      }
    });
    try {
      await loginViaUi(page, superAdmin.email, superAdmin.password, '/login');
      await page.waitForURL((url) => url.pathname === '/' || url.pathname.startsWith('/admin'), {
        timeout: 15_000,
      });
      await page.goto('/admin/dashboard');
      await expect(page).toHaveURL(/\/admin\/dashboard/);
      await expect(page.getByRole('heading', { name: /platform overview/i })).toBeVisible();
      await page.goto('/admin/organizations');
      await expect(page).toHaveURL(/\/admin\/organizations/);
      await expect(page.getByRole('heading', { name: /manage organizations/i })).toBeVisible();
      await page.goto('/admin/users');
      await expect(page).toHaveURL(/\/admin\/users/);
      await expect(page.getByRole('heading', { name: /manage users/i })).toBeVisible();
    } catch (err) {
      throw new Error(`${err instanceof Error ? err.message : String(err)}\nTRACE: ${authResponses.join(' | ')}`);
    }
  });

  test('5. blocks candidate UI navigation to /admin/dashboard with /unauthorized redirect', async ({
    page,
  }) => {
    await loginViaUi(page, candidate.email, candidate.password, '/login');
    await page.waitForURL((url) => url.pathname === '/' || url.pathname.startsWith('/candidate'), {
      timeout: 15_000,
    });
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/unauthorized/);
  });
});
