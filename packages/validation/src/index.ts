import { z } from 'zod';

const emptyToUndefined = (val: unknown): unknown =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

const optionalTrimmedString = z.preprocess(emptyToUndefined, z.string().trim().min(1).optional());
const optionalUrl = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .url()
    .refine(
      (val) => val.startsWith('http://') || val.startsWith('https://'),
      'URL must start with http:// or https://',
    )
    .optional(),
);
const optionalEmail = z.preprocess(emptyToUndefined, z.string().trim().email().optional());
const optionalPostgresUrl = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .refine(
      (val) => val.startsWith('postgresql://') || val.startsWith('postgres://'),
      'Connection URL must start with postgresql:// or postgres://',
    )
    .optional(),
);
const optionalBoolEnum = z.preprocess(emptyToUndefined, z.enum(['true', 'false']).optional());
const optionalIntInRange = (min: number, max: number) =>
  z.preprocess(emptyToUndefined, z.coerce.number().int().min(min).max(max).optional());

export const apiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  // Render injects PORT automatically; takes precedence over API_PORT when set.
  PORT: optionalIntInRange(1, 65535),
  API_PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(65535).default(4000)),
  API_PREFIX: z
    .string()
    .min(1)
    .regex(/^[a-zA-Z0-9_-]+(\/[a-zA-Z0-9_-]+)*$/, 'API_PREFIX must not have leading or trailing slashes')
    .default('api/v1'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:3000'),
  TRUST_PROXY: z.preprocess(emptyToUndefined, z.enum(['true', 'false']).default('false')),
  DATABASE_URL: optionalPostgresUrl,
  // Direct (non-pooled) PostgreSQL URL used by Prisma migrations (e.g., Neon direct endpoint).
  DIRECT_URL: optionalPostgresUrl,
  JWT_ACCESS_SECRET: z.preprocess(
    emptyToUndefined,
    z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters').optional(),
  ),
  JWT_REFRESH_SECRET: z.preprocess(
    emptyToUndefined,
    z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters').optional(),
  ),
  JWT_ACCESS_EXPIRES_IN: z.string().min(1).default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().min(1).default('7d'),
  COOKIE_DOMAIN: optionalTrimmedString,
  COOKIE_SECURE: optionalBoolEnum,
  COOKIE_SAME_SITE: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : typeof val === 'string' ? val.trim().toLowerCase() : val),
    z.enum(['lax', 'strict', 'none']).default('lax'),
  ),
  APP_PUBLIC_URL: z
    .string()
    .url('APP_PUBLIC_URL must be a valid URL')
    .default('http://localhost:3000'),
  EMAIL_PROVIDER: z.preprocess(emptyToUndefined, z.enum(['mock', 'smtp']).default('mock')),
  SMTP_HOST: optionalTrimmedString,
  SMTP_PORT: optionalIntInRange(1, 65535),
  SMTP_SECURE: optionalBoolEnum,
  SMTP_USER: optionalTrimmedString,
  SMTP_PASS: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  EMAIL_FROM_ADDRESS: optionalEmail,
  EMAIL_FROM_NAME: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  STORAGE_PROVIDER: z.preprocess(emptyToUndefined, z.enum(['local', 's3']).default('local')),
  LOCAL_STORAGE_DIR: optionalTrimmedString,
  MAX_UPLOAD_BYTES: optionalIntInRange(1024, 50 * 1024 * 1024),
  S3_ENDPOINT: optionalUrl,
  S3_REGION: optionalTrimmedString,
  S3_BUCKET: optionalTrimmedString,
  S3_ACCESS_KEY_ID: optionalTrimmedString,
  S3_SECRET_ACCESS_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  S3_SIGNED_URL_TTL_SECONDS: optionalIntInRange(60, 900),
  // Zero-cost Cloudflare R2 Standard safeguards (defaults stay well under 10 GB / 1M A / 10M B free tier).
  STORAGE_MAX_TOTAL_BYTES: optionalIntInRange(1024 * 1024, 100 * 1024 * 1024 * 1024),
  STORAGE_WARN_THRESHOLD_PERCENT: optionalIntInRange(1, 99),
  STORAGE_MAX_MONTHLY_CLASS_A_OPS: optionalIntInRange(100, 100_000_000),
  STORAGE_MAX_MONTHLY_CLASS_B_OPS: optionalIntInRange(100, 100_000_000),
  STORAGE_ALLOW_PRODUCTION_UPLOADS: optionalBoolEnum,
  CLAMAV_HOST: optionalTrimmedString,
  CLAMAV_PORT: optionalIntInRange(1, 65535),
  CLAMAV_TIMEOUT_MS: optionalIntInRange(1000, 60000),
  MALWARE_SCAN_REQUIRED: optionalBoolEnum,
  // Judge0 CE coding sandbox (leave JUDGE0_API_URL unset to safely return BLOCKED status).
  JUDGE0_API_URL: optionalUrl,
  JUDGE0_AUTH_TOKEN: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  JUDGE0_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  JUDGE0_TIMEOUT_MS: optionalIntInRange(1000, 60000),
  JUDGE0_POLL_TIMEOUT_MS: optionalIntInRange(1000, 120000),
  JUDGE0_MAX_RETRIES: optionalIntInRange(0, 5),
  // AI provider configuration (mock default requires no paid API key).
  AI_PROVIDER: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : typeof val === 'string' ? val.trim().toLowerCase() : val),
    z.enum(['mock', 'gemini', 'ollama']).default('mock'),
  ),
  AI_TIMEOUT_MS: optionalIntInRange(1000, 120000),
  AI_ORG_DAILY_LIMIT: optionalIntInRange(1, 100000),
  GEMINI_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  GEMINI_MODEL: optionalTrimmedString,
  OLLAMA_BASE_URL: optionalUrl,
  OLLAMA_MODEL: optionalTrimmedString,
  ALERT_WEBHOOK_URL: optionalUrl,
}).superRefine((env, ctx) => {
  if (env.COOKIE_SAME_SITE === 'none' && env.COOKIE_SECURE === 'false') {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['COOKIE_SECURE'],
      message: 'COOKIE_SECURE must be true when COOKIE_SAME_SITE=none',
    });
  }
  if (env.AI_PROVIDER === 'gemini' && !env.GEMINI_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['GEMINI_API_KEY'],
      message: 'GEMINI_API_KEY is required when AI_PROVIDER=gemini',
    });
  }
  if (env.NODE_ENV === 'production' && env.AI_PROVIDER === 'ollama' && !env.OLLAMA_BASE_URL) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['OLLAMA_BASE_URL'],
      message: 'OLLAMA_BASE_URL is required in production when AI_PROVIDER=ollama',
    });
  }
  if (env.STORAGE_PROVIDER === 's3') {
    for (const key of ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const) {
      if (!env[key]) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key} is required when STORAGE_PROVIDER=s3`,
        });
      }
    }
  }
  if (env.NODE_ENV === 'production' && env.MALWARE_SCAN_REQUIRED === 'false') {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['MALWARE_SCAN_REQUIRED'],
      message: 'MALWARE_SCAN_REQUIRED cannot be disabled in production',
    });
  }
  if (
    env.NODE_ENV === 'production' &&
    env.STORAGE_PROVIDER === 's3' &&
    env.S3_ENDPOINT &&
    !env.S3_ENDPOINT.startsWith('https://')
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['S3_ENDPOINT'],
      message: 'S3_ENDPOINT must use https:// in production',
    });
  }
  if (
    env.NODE_ENV === 'production' &&
    env.STORAGE_ALLOW_PRODUCTION_UPLOADS === 'true' &&
    !env.CLAMAV_HOST
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['CLAMAV_HOST'],
      message: 'CLAMAV_HOST is required when STORAGE_ALLOW_PRODUCTION_UPLOADS=true in production',
    });
  }
  if (env.NODE_ENV === 'production' && env.MALWARE_SCAN_REQUIRED === 'true' && !env.CLAMAV_HOST) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['CLAMAV_HOST'],
      message: 'CLAMAV_HOST is required in production when MALWARE_SCAN_REQUIRED=true',
    });
  }
  if (env.EMAIL_PROVIDER === 'smtp') {
    if (!env.SMTP_HOST) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SMTP_HOST'],
        message: 'SMTP_HOST is required when EMAIL_PROVIDER=smtp',
      });
    }
    if (!env.EMAIL_FROM_ADDRESS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['EMAIL_FROM_ADDRESS'],
        message: 'EMAIL_FROM_ADDRESS is required when EMAIL_PROVIDER=smtp',
      });
    }
  }
  if (env.NODE_ENV === 'production') {
    if (!env.DATABASE_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL is required in production',
      });
    }
    if (!env.JWT_ACCESS_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_ACCESS_SECRET'],
        message: 'JWT_ACCESS_SECRET is required in production',
      });
    }
    if (!env.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET is required in production',
      });
    }
    if (
      env.JWT_ACCESS_SECRET &&
      env.JWT_REFRESH_SECRET &&
      env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct in production',
      });
    }
    const origins = env.CORS_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean);
    if (origins.length === 0 || origins.includes('*')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGIN'],
        message: 'CORS_ORIGIN must list explicit trusted origins (wildcards forbidden) in production',
      });
    }
  }
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
