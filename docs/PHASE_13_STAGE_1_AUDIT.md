# Phase 13 — Stage 1: Production Security & Dependency Audit

**Date:** 2026-12-26  
**Scope:** Dependency vulnerability analysis (`npm audit`), secret hygiene, API/Web HTTP security headers, environment validation, and reverse-proxy configuration.

## 1. Secret & Git Hygiene — PASS
- Checked `git ls-files` for `.env`, `.pem`, `.key`, `.db`, and `uploads/`: **0 tracked secret/private files**.
- Regex scan across `apps/api/src` and `apps/web/src` for API keys (`AIza*`, `sk-*`, `AKIA*`, private key headers): **0 matches**.
- `.gitignore` excludes `.env`, `**/.env`, `.env.*`, `uploads/`, and SQLite DB artifacts.

## 2. Production Dependency Audit (`npm audit --omit=dev`)
**Counts:** `critical: 0`, `high: 8`, `moderate: 6`, `low: 0`, **`total: 14`**

| Package | Severity | Direct | Advisory Summary | Remediation Path |
| :--- | :--- | :--- | :--- | :--- |
| `@nestjs/common` | moderate | yes | Transitively pulls `file-type` (ASF infinite loop / ZIP bomb DoS) | Requires breaking NestJS ecosystem upgrade (`ERESOLVE` conflict with `@nestjs/jwt@10.2.0`) |
| `@nestjs/config` | high | yes | Transitively pulls `lodash` (`_.template` / prototype pollution) | SemVer major (`@nestjs/config@12.x`) |
| `@nestjs/core` | moderate | yes | `@nestjs/core` advisory + `@nestjs/platform-express` | SemVer major (`@nestjs/core@12.x`) |
| `@nestjs/platform-express` | high | yes | `body-parser` + `multer` DoS advisories | SemVer major (`@nestjs/platform-express@12.x`) |
| `@nestjs/swagger` | high | yes | `js-yaml` + `lodash` advisories | SemVer major (`@nestjs/swagger@11.x`; note Swagger is disabled in `NODE_ENV=production`) |
| `ajv` | moderate | no | ReDoS with `$data` option | Transitive |
| `body-parser` | high | no | DoS via compressed body / invalid limit | Fixed by `@nestjs/platform-express` major upgrade |
| `file-type` | moderate | no | ASF infinite loop / ZIP bomb DoS | Transitive via `@nestjs/common` |
| `js-yaml` | high | no | Prototype pollution / quadratic DoS | Fixed by `@nestjs/swagger` major upgrade (Swagger disabled in prod) |
| `lodash` | high | no | Code injection in `_.template` / prototype pollution | Fixed by `@nestjs/swagger` & `@nestjs/config` major upgrades |
| `multer` | high | no | Multipart DoS advisories | Fixed by `@nestjs/platform-express` major upgrade |
| `next` | moderate | yes | Transitively pulls `postcss` | SemVer major (`next@16.x`); evaluate in dedicated PR |
| `postcss` | high | no | CSS stringify / sourceMappingURL `.map` read (build-time) | Fixed by `next@16.x` major upgrade |
| `qs` | moderate | no | DoS via `qs.stringify` / bracket-key parsing | Transitive |

### Why No Blind Dependency Upgrades Were Performed
Running `npm audit fix --omit=dev --dry-run` failed with `ERESOLVE`: upgrading `@nestjs/common` collides with `@nestjs/jwt@10.2.0` (`peer @nestjs/common@"^8.0.0 || ^9.0.0 || ^10.0.0"`). All remaining production High advisories require coordinated major upgrades (`NestJS 12` / `Next.js 16`).

### Dev-Only Critical Advisories (3)
- `vitest@2.1.8` → `tinypool`, `vite` (3 critical advisories affecting **dev/UI server only**, not production runtime). Upgrading `vitest` locally is blocked by Node `v20.15.1` (`ERR_REQUIRE_ESM`); upgrade local Node to `22 LTS` or `24 LTS` (matching Docker/CI) before bumping Vitest.

## 3. Code Changes Applied (Stage 1)
1. **[apps/web/next.config.js](file:///d:/skillforge-ai/apps/web/next.config.js):** Disabled `poweredByHeader` and added HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-DNS-Prefetch-Control: off`).
2. **[packages/validation/src/index.ts](file:///d:/skillforge-ai/packages/validation/src/index.ts):** Enforced non-empty, non-wildcard `CORS_ORIGIN` when `NODE_ENV === 'production'`.
3. **[apps/api/src/main.ts](file:///d:/skillforge-ai/apps/api/src/main.ts):** Explicitly disabled `x-powered-by`, added opt-in `TRUST_PROXY=true` support for accurate client IPs behind reverse proxies, and enabled Helmet HSTS (`maxAge: 31536000, includeSubDomains: true`) in production plus `crossOriginResourcePolicy: 'same-site'`.

## 4. Known Gaps Deferred to Next Stages
- **Global rate limiting (`APP_GUARD`):** `ThrottlerModule` is registered globally, but `ThrottlerGuard` is currently applied only on `AuthController` (not yet on `/organizations`, `/candidates`, `/ai`, `/analytics`, `/admin`). Scheduled for **Stage 2**.
- **Major dependency upgrades:** NestJS `10.x → 11/12.x` and Next.js `15.5 → 16.x` should be executed in dedicated, regression-tested branches.
- **External infra not yet provisioned:** Judge0 CE sandbox, production SMTP, private object storage + malware scanning, automated PostgreSQL backup/restore jobs, and centralized monitoring/alerting (Stages 3–6).
