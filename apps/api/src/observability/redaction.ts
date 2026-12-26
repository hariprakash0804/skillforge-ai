const REDACTED = '[REDACTED]';

const SENSITIVE_KEY_PATTERN =
  /(password|passwd|secret|token|authorization|cookie|set-cookie|apikey|api_key|smtppass|smtp_pass|signedurl|signed_url|resumeurl|resume_url|expectedoutput|expected_output|sourcecode|source_code|stdin|stdout|stderr|credentials|^answer$|^answers$|^code$)/i;

const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const DB_URL_PATTERN = /\b(postgres(?:ql)?):\/\/[^:\s]+:[^@\s]+@/gi;

export function redactString(input: string): string {
  return input
    .replace(JWT_PATTERN, REDACTED)
    .replace(DB_URL_PATTERN, `$1://${REDACTED}@`);
}

/**
 * Recursively redacts sensitive keys, JWTs, and database credentials.
 * Safe against circular references and never throws.
 */
export function redactSensitiveData(value: unknown, seen = new WeakSet<object>(), depth = 0): unknown {
  try {
    if (value === null || value === undefined) return value;
    if (typeof value === 'string') return redactString(value);
    if (typeof value !== 'object') return value;
    if (depth > 6) return '[TRUNCATED]';

    if (value instanceof Error) {
      return {
        name: value.name,
        message: redactString(value.message),
        stack: value.stack ? redactString(value.stack) : undefined,
      };
    }

    if (seen.has(value)) return '[CIRCULAR]';
    seen.add(value);

    if (Array.isArray(value)) {
      return value.slice(0, 50).map((item) => redactSensitiveData(item, seen, depth + 1));
    }

    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        result[key] = REDACTED;
      } else {
        result[key] = redactSensitiveData(entry, seen, depth + 1);
      }
    }
    return result;
  } catch {
    return '[REDACTION_ERROR]';
  }
}
