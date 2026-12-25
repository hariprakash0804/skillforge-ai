import { expect, test } from '@playwright/test';

test.describe('SkillForge AI E2E Smoke Journeys', () => {
  test('landing page loads and links to login/register', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('SkillForge AI')).toBeVisible();
    await expect(page.getByRole('link', { name: /sign in/i })).toBeVisible();
  });

  test('unauthenticated user is redirected away from protected portals', async ({ page }) => {
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('forgot-password honestly indicates email delivery is not configured', async ({ page }) => {
    await page.goto('/forgot-password');
    await expect(page.getByText(/not configured/i)).toBeVisible();
  });
});
