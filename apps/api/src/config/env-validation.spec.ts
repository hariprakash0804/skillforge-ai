import { apiEnvSchema } from '@skillforge/validation';

describe('apiEnvSchema validation', () => {
  const validProdBase = {
    NODE_ENV: 'production',
    PORT: '10000',
    API_PREFIX: 'api/v1',
    CORS_ORIGIN: 'https://app.skillforge.example',
    TRUST_PROXY: 'true',
    DATABASE_URL: 'postgresql://user:pass@ep-pooler.neon.tech/db?sslmode=require',
    DIRECT_URL: 'postgresql://user:pass@ep-direct.neon.tech/db?sslmode=require',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    JWT_REFRESH_SECRET: 'b'.repeat(32),
    APP_PUBLIC_URL: 'https://app.skillforge.example',
    COOKIE_SAME_SITE: 'lax',
    COOKIE_SECURE: 'true',
  };

  it('accepts a minimal dev config with blank optional env placeholders', () => {
    const parsed = apiEnvSchema.safeParse({
      NODE_ENV: 'development',
      SMTP_HOST: '',
      SMTP_PORT: '',
      EMAIL_FROM_ADDRESS: '',
      JUDGE0_API_URL: '',
      JUDGE0_TIMEOUT_MS: '',
      S3_ENDPOINT: '',
      ALERT_WEBHOOK_URL: '',
      COOKIE_DOMAIN: '',
      DIRECT_URL: '',
      GEMINI_API_KEY: '',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.TRUST_PROXY).toBe('false');
      expect(parsed.data.COOKIE_SAME_SITE).toBe('lax');
      expect(parsed.data.AI_PROVIDER).toBe('mock');
      expect(parsed.data.API_PORT).toBe(4000);
    }
  });

  it('accepts a valid production config with Render PORT and Neon pooled/direct URLs', () => {
    const parsed = apiEnvSchema.safeParse(validProdBase);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.PORT).toBe(10000);
      expect(parsed.data.TRUST_PROXY).toBe('true');
    }
  });

  it('rejects COOKIE_SAME_SITE=none when COOKIE_SECURE=false', () => {
    const parsed = apiEnvSchema.safeParse({
      ...validProdBase,
      COOKIE_SAME_SITE: 'none',
      COOKIE_SECURE: 'false',
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((i) => i.path.join('.') === 'COOKIE_SECURE')).toBe(true);
    }
  });

  it('rejects AI_PROVIDER=gemini without GEMINI_API_KEY', () => {
    const parsed = apiEnvSchema.safeParse({
      ...validProdBase,
      AI_PROVIDER: 'gemini',
      GEMINI_API_KEY: '',
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((i) => i.path.join('.') === 'GEMINI_API_KEY')).toBe(true);
    }
  });

  it('rejects AI_PROVIDER=ollama in production without OLLAMA_BASE_URL', () => {
    const parsed = apiEnvSchema.safeParse({
      ...validProdBase,
      AI_PROVIDER: 'ollama',
      OLLAMA_BASE_URL: '',
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((i) => i.path.join('.') === 'OLLAMA_BASE_URL')).toBe(true);
    }
  });

  it('rejects invalid JUDGE0_API_URL, TRUST_PROXY, and PORT values', () => {
    const parsed = apiEnvSchema.safeParse({
      ...validProdBase,
      PORT: '99999',
      TRUST_PROXY: 'yes',
      JUDGE0_API_URL: 'ftp://judge0.internal',
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const paths = parsed.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('PORT');
      expect(paths).toContain('TRUST_PROXY');
      expect(paths).toContain('JUDGE0_API_URL');
    }
  });

  it('rejects wildcard CORS_ORIGIN and identical JWT secrets without leaking secret values', () => {
    const secretValue = 'super-sensitive-secret-value-1234567890';
    const parsed = apiEnvSchema.safeParse({
      ...validProdBase,
      CORS_ORIGIN: '*',
      JWT_ACCESS_SECRET: secretValue,
      JWT_REFRESH_SECRET: secretValue,
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const formatted = parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      expect(formatted).toContain('CORS_ORIGIN');
      expect(formatted).toContain('JWT_REFRESH_SECRET');
      expect(formatted).not.toContain(secretValue);
    }
  });
});
