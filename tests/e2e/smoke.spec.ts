import { expect, test } from './fixtures/auth';

test.describe('SkillForge AI E2E Smoke Journeys', () => {
  test('homepage loads and exposes authentication entry links', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('SkillForge AI').first()).toBeVisible();
    await expect(page.getByRole('link', { name: /sign in/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /get started|register|sign up/i }).first()).toBeVisible();
  });

  test('login page renders accessible email and password controls', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
  });

  test('registration page renders form fields and sign-in link', async ({ page }) => {
    await page.goto('/register');
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /create account|register|sign up/i })).toBeVisible();
  });

  test('forgot-password page renders form, validates email client-side, and links back to login', async ({
    page,
  }) => {
    await page.goto('/forgot-password');
    const emailInput = page.getByLabel(/email address/i);
    await expect(emailInput).toBeVisible();
    await expect(page.getByRole('button', { name: /send reset instructions/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /back to sign in/i })).toBeVisible();

    await emailInput.fill('not-an-email');
    await page.getByRole('button', { name: /send reset instructions/i }).click();
    await expect(page.getByText(/enter a valid email address/i)).toBeVisible();
  });

  test('unauthenticated user is redirected away from protected admin portal', async ({ page }) => {
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });
});
