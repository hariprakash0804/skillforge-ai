import { randomBytes, randomUUID } from 'node:crypto';
import path from 'node:path';

export interface SyntheticUser {
  name: string;
  email: string;
  password: string;
}

export interface SyntheticOrganization {
  name: string;
  slug: string;
}

export function createRunId(): string {
  return `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
}

/**
 * Generates a strong synthetic password at runtime (never hardcoded secrets).
 */
export function createSyntheticPassword(): string {
  const entropy = randomBytes(9).toString('base64url').replace(/[^a-zA-Z0-9]/g, 'x');
  return `SfE2e!${entropy}9aA`;
}

export function createSyntheticUser(runId: string, label: string): SyntheticUser {
  const safeLabel = label.toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 24) || 'user';
  return {
    name: `E2E ${safeLabel}`,
    email: `e2e-${runId}-${safeLabel}@example.test`,
    password: createSyntheticPassword(),
  };
}

export function createSyntheticOrganization(runId: string, label = 'org'): SyntheticOrganization {
  const safeLabel = label.toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 24) || 'org';
  return {
    name: `E2E ${safeLabel.toUpperCase()} ${runId}`,
    slug: `e2e-${runId}-${safeLabel}`,
  };
}

export function getSyntheticPdfFixturePath(): string {
  return path.resolve(__dirname, 'files', 'sample-resume.pdf');
}
