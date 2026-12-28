/**
 * Strict environment and database safety guards for SkillForge AI E2E tests.
 * Never logs raw connection strings, credentials, cookies, or JWTs.
 */

export interface E2eEnvironment {
  baseUrl: string;
  apiUrl: string;
  databaseUrl?: string;
}

const FORBIDDEN_DB_HOSTS = ['neon.tech', 'onrender.com', 'supabase.co', 'rds.amazonaws.com'];
const FORBIDDEN_APP_HOSTS = ['skillforge-ai-omega-eight.vercel.app', 'skillforge-ai-4zq3.onrender.com'];

export function assertSafeExecutionMode(): void {
  const nodeEnv = (process.env.NODE_ENV ?? '').trim().toLowerCase();
  const e2eEnv = (process.env.E2E_ENV ?? '').trim().toLowerCase();

  if (nodeEnv === 'production') {
    throw new Error('SAFETY ABORT: Refusing to run E2E test fixtures when NODE_ENV=production.');
  }
  if (e2eEnv === 'production' || e2eEnv === 'staging') {
    throw new Error(`SAFETY ABORT: Refusing to run E2E test fixtures against E2E_ENV=${e2eEnv}.`);
  }
}

export function getE2eUrls(): { baseUrl: string; apiUrl: string } {
  assertSafeExecutionMode();
  const baseUrl = (process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3000').replace(/\/+$/, '');
  const apiUrl = (process.env.E2E_API_URL ?? 'http://127.0.0.1:4000/api/v1').replace(/\/+$/, '');

  for (const raw of [baseUrl, apiUrl]) {
    let host = '';
    try {
      host = new URL(raw).hostname.toLowerCase();
    } catch {
      throw new Error('SAFETY ABORT: E2E_BASE_URL / E2E_API_URL must be valid HTTP(S) URLs.');
    }
    if (FORBIDDEN_APP_HOSTS.includes(host) || host.endsWith('.vercel.app') || host.endsWith('.onrender.com')) {
      throw new Error(
        `SAFETY ABORT: Refusing to execute destructive/mutating E2E fixtures against remote host "${host}".`,
      );
    }
  }

  return { baseUrl, apiUrl };
}

/**
 * Validates and returns a disposable local/CI PostgreSQL URL for E2E fixtures.
 * Aborts unconditionally if the URL is missing, targets Neon/remote hosts,
 * or lacks "_test" / "_e2e" in the database name.
 */
export function getValidatedE2eDatabaseUrl(): string {
  assertSafeExecutionMode();
  const raw = (process.env.E2E_DATABASE_URL ?? process.env.DATABASE_URL ?? '').trim();
  if (!raw) {
    throw new Error(
      'SAFETY ABORT: E2E_DATABASE_URL (or DATABASE_URL) must be set to a disposable *_test or *_e2e PostgreSQL database.',
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('SAFETY ABORT: E2E database URL is not a valid URL.');
  }

  if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
    throw new Error('SAFETY ABORT: E2E database URL must use postgresql:// or postgres://.');
  }

  const host = parsed.hostname.toLowerCase();
  for (const forbidden of FORBIDDEN_DB_HOSTS) {
    if (host === forbidden || host.endsWith(`.${forbidden}`) || host.includes(forbidden)) {
      throw new Error(`SAFETY ABORT: Refusing to run E2E database operations against "${forbidden}".`);
    }
  }

  const dbName = parsed.pathname.replace(/^\/+/, '').split('?')[0].toLowerCase();
  if (!dbName || (!dbName.includes('_test') && !dbName.includes('_e2e'))) {
    throw new Error(
      `SAFETY ABORT: E2E database name "${dbName || '<empty>'}" must contain "_test" or "_e2e".`,
    );
  }

  return raw;
}

export function getE2eEnvironment(): E2eEnvironment {
  const { baseUrl, apiUrl } = getE2eUrls();
  const hasDb = Boolean((process.env.E2E_DATABASE_URL ?? process.env.DATABASE_URL ?? '').trim());
  return {
    baseUrl,
    apiUrl,
    ...(hasDb ? { databaseUrl: getValidatedE2eDatabaseUrl() } : {}),
  };
}
