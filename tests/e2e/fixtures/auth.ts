import { test as base, expect, type Page } from '@playwright/test';
import { E2eApiClient } from './api';
import { getE2eUrls } from './env';
import { createRunId } from './test-data';

export interface E2eFixtures {
  runId: string;
  api: E2eApiClient;
  e2eUrls: { baseUrl: string; apiUrl: string };
}

export const test = base.extend<E2eFixtures>({
  runId: async ({}, use) => {
    await use(createRunId());
  },
  e2eUrls: async ({}, use) => {
    await use(getE2eUrls());
  },
  api: async ({ request, e2eUrls }, use) => {
    await use(new E2eApiClient(request, e2eUrls.apiUrl));
  },
});

/**
 * Signs in through the UI without printing credentials or tokens.
 */
export async function loginViaUi(page: Page, email: string, password: string, path = '/login'): Promise<void> {
  await page.goto(path);
  await page.getByLabel(/email/i).fill(email);
  await page.locator('input[type="password"]').first().fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
}

export { expect };
