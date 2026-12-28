import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from './fixtures/auth';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'test-results', 'stage-17-8-screenshots');

test.describe('Stage 17.8 — Frontend Quality, Responsive, Theme & Accessibility', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test('1. navigates public & auth routes with zero page errors and no desktop horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const routes = [
      '/',
      '/features',
      '/pricing',
      '/security',
      '/docs',
      '/status',
      '/login',
      '/register',
      '/organization/login',
      '/organization/register',
      '/forgot-password',
      '/unauthorized',
    ];

    for (const route of routes) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('body')).toBeVisible();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
      );
      expect(hasOverflow, `Horizontal overflow detected on ${route} (1440px)`).toBe(false);
    }

    await page.goto('/');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'landing-desktop-dark.png'), fullPage: false });
    expect(errors).toEqual([]);
  });

  test('2. switches dark/light theme and persists choice across full page reload', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');

    const html = page.locator('html');
    const beforeClass = (await html.getAttribute('class')) ?? '';
    const beforeTheme = (await html.getAttribute('data-theme')) ?? '';

    const themeBtn = page.getByRole('button', { name: /switch to (light|dark) theme/i }).first();
    await expect(themeBtn).toBeVisible();
    await themeBtn.click();

    await page.waitForTimeout(200);
    const afterClass = (await html.getAttribute('class')) ?? '';
    const afterTheme = (await html.getAttribute('data-theme')) ?? '';
    expect(afterClass !== beforeClass || afterTheme !== beforeTheme).toBe(true);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'login-theme-toggled.png') });

    // Full reload must preserve the chosen theme
    await page.reload();
    const reloadedClass = (await html.getAttribute('class')) ?? '';
    const reloadedTheme = (await html.getAttribute('data-theme')) ?? '';
    expect(reloadedClass).toBe(afterClass);
    expect(reloadedTheme).toBe(afterTheme);
  });

  test('3. verifies responsive mobile layout (390x844) with zero horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ['/', '/login', '/organization/login', '/register']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('body')).toBeVisible();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
      );
      expect(hasOverflow, `Horizontal overflow detected on ${route} (390px mobile)`).toBe(false);
    }

    await page.goto('/organization/login');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'org-login-mobile.png') });
  });

  test('4. verifies keyboard Tab navigation, accessible labels, form validation, and error alert states', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');

    const emailInput = page.getByLabel(/email/i);
    const passwordInput = page.locator('input[type="password"]').first();
    await expect(emailInput).toBeVisible();
    await expect(passwordInput).toBeVisible();

    // Password visibility toggle has accessible label
    const toggleBtn = page.getByRole('button', { name: /show password/i });
    await expect(toggleBtn).toBeVisible();
    await toggleBtn.click();
    await expect(page.getByRole('button', { name: /hide password/i })).toBeVisible();

    // Empty submit surfaces accessible validation error messages
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByText(/valid email/i)).toBeVisible();

    // Invalid credentials trigger real API error state alert (role="alert")
    await emailInput.fill('nonexistent-quality@example.test');
    await passwordInput.or(page.locator('input[name="password"]')).first().fill('WrongPass!123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('alert').filter({ hasText: /invalid|unable|error/i }).first()).toBeVisible();

    // Keyboard Tab navigation moves focus visibly across interactive controls
    await page.goto('/organization/login');
    await page.keyboard.press('Tab');
    const activeTag = await page.evaluate(() => document.activeElement?.tagName ?? '');
    expect(['A', 'BUTTON', 'INPUT']).toContain(activeTag);
  });

  test('5. renders cleanly under prefers-reduced-motion: reduce', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByText('SkillForge AI').first()).toBeVisible();
    const reduced = await page.evaluate(
      () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    expect(reduced).toBe(true);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'landing-reduced-motion.png') });
    expect(errors).toEqual([]);
  });
});
