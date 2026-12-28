# SkillForge AI — Phase 19: Final Security Audit

**Date:** 2026-12-28  
**Base Commit:** `8ef6e15` (plus Stage 16.1 frontend `/reset-password` & `/verify-email` pages)  
**Scope:** Live non-destructive staging verification, production dependency audit (`npm audit --omit=dev`), secrets hygiene, rate limits, authentication cookies, CORS, security headers, migrations, and privacy/data retention.

---

## 1. Live Non-Destructive Staging Verification

Executed **8 strictly read-only** HTTP checks against live Render and Vercel deployments (`2026-12-28T09:37:31Z`). Zero mutations, zero load generation, zero credentials transmitted.

| Check | Target | Status | Latency (ms) | Result | Key Evidence |
| :--- | :--- | ---: | ---: | :--- | :--- |
| Frontend availability | `GET https://skillforge-ai-omega-eight.vercel.app/` | `200` | `3060` | **PASS** | `HSTS: max-age=63072000; includeSubDomains; preload`, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, no `X-Powered-By` |
| API health | `GET /api/v1/health` | `200` | `3344` | **PASS** | `environment: "production"`, `database.status: "connected"`, `uptimeSeconds: 246`, Helmet CSP/HSTS/`nosniff`/`no-referrer` |
| API liveness | `GET /api/v1/health/live` | `200` | `2351` | **PASS** | Decoupled from DB; returns `x-request-id` |
| API readiness | `GET /api/v1/health/ready` | `200` | `2700` | **PASS** | `ready: true`, `database.status: "connected"`, **`database.latencyMs: 347 ms`** (Render↔Neon RTT) |
| CORS trusted origin | `OPTIONS /api/v1/health` (`Origin: Vercel`) | `204` | `2294` | **PASS** | `access-control-allow-origin: https://skillforge-ai-omega-eight.vercel.app`, `access-control-allow-credentials: true` |
| CORS untrusted origin | `OPTIONS /api/v1/health` (`Origin: https://evil.example.com`) | `404` | `3058` | **PASS** | **No** `access-control-allow-origin` header echoed |
| Unauth admin endpoint | `GET /api/v1/admin/overview` | `401` | `2268` | **PASS** | Returns generic `Authentication token is required` with `requestId` + `timestamp` |
| Refresh cookie check | `POST /api/v1/auth/refresh` (no cookie, `Origin: Vercel`) | `401` | `2288` | **WARNING** | Returned `HttpOnly; Secure; SameSite=Lax` (**see Finding F-01 below!**) |

### Finding F-01 (HIGH — Staging Cookie Configuration): Cross-Site `SameSite=Lax` Refresh Cookie
- **Observed on live Render:** `set-cookie: sf_refresh_token=; Path=[REDACTED]; Expires=...; HttpOnly; Secure; SameSite=Lax`
- **Impact:** `vercel.app` and `onrender.com` are separate registrable sites on the Public Suffix List. Modern browsers suppress `SameSite=Lax` cookies on cross-site `fetch(..., { credentials: 'include' })` requests, breaking silent session refresh / full-page reload persistence on staging unless configured as same-site.
- **Recommended Fix (Zero-Cost):**
  - Enable the existing Vercel same-site rewrite already implemented in [next.config.js](file:///d:/skillforge-ai/apps/web/next.config.js): set `API_PROXY_TARGET=https://skillforge-ai-4zq3.onrender.com` and `NEXT_PUBLIC_API_URL=/api/v1` on Vercel so cookies are strictly first-party (`SameSite=Lax` works seamlessly across all browsers, including Safari ITP and Incognito!).
  - Alternative: place both frontend and API under a shared custom domain (e.g., `app.example.com` + `api.example.com`). Avoid relying solely on `COOKIE_SAME_SITE=none` due to third-party cookie restrictions.

### Finding F-02 (LOW — Expected): Swagger Docs Disabled in Production
- `nodeEnv === 'production'` confirmed via `/health`; Swagger `/api/docs` is gated behind `nodeEnv !== 'production'` in `main.ts`.

### Finding F-03 (LOW — Observation): Live `OPTIONS` Handling on Untrusted Origin
- Untrusted `OPTIONS /api/v1/health` returned `404` with no CORS allow headers (secure — browser blocks cross-origin access), while trusted origin returned `204`.

---

## 2. Production Dependency Audit (`npm audit --omit=dev`)

**Summary:** **`0` Critical** | **`8` High** | **`6` Moderate** | **`0` Low** (`14` total packages).  
No blind `npm audit fix --force` was executed because all High advisories require breaking semver-major upgrades (`@nestjs/*` `10 → 12`, `@nestjs/swagger` `→ 11.4.8`, `next` `15.5.31 → 16.5.3`).

| Package | Severity | Direct? | Fix Path | Key Advisory / Risk Assessment for SkillForge AI |
| :--- | :--- | :--- | :--- | :--- |
| `body-parser` | High | No (`@nestjs/platform-express`) | Major (`@nestjs/platform-express@12.7.6`) | `1243073` DoS via trailing bytes after compressed body; `1123977` invalid limit value. **Mitigated partially:** explicit `1mb` JSON/urlencoded limits + global `ThrottlerGuard` + Cloudflare/Render edge. |
| `multer` | High | No (`@nestjs/platform-express`) | Major (`@nestjs/platform-express@12.7.6`) | Multipart DoS / recursion / async `fileFilter` advisories (`1113635`–`1243083`). **Mitigated in production:** `STORAGE_ALLOW_PRODUCTION_UPLOADS=false` keeps production resume uploads **disabled** until live ClamAV + R2 are provisioned; route throttled (`15/min`). |
| `js-yaml` | High | No (`@nestjs/swagger`) | Major (`@nestjs/swagger@11.4.8`) | YAML merge-key CPU DoS / prototype pollution (`CVE-2026-59870`, `1123911`, `1193727`). **Low runtime exposure:** Swagger UI/YAML generation is disabled in `NODE_ENV=production`. |
| `lodash` | High | No (`@nestjs/config`, `@nestjs/swagger`) | Major | `1115806` `_.template` code injection; `1244531` prototype pollution (`_.unset`/`_.omit`/`_.pullAt`). **Low runtime exposure:** no user-controlled `_.template` or dynamic lodash calls in app code. |
| `postcss` | High | No (`next`) | Major (`next@16.5.3`) | `1124252`, `1139510` arbitrary `.map` file read via CSS `sourceMappingURL`. **Build-time exposure:** SkillForge does not compile user-submitted CSS at runtime. |
| `@nestjs/config`, `@nestjs/platform-express`, `@nestjs/swagger` | High | Yes | Major (`12.x` / `11.x`) | Transitive wrappers of `lodash`, `body-parser`, `multer`, `js-yaml` above. Plan dedicated migration sprint (NestJS `10 → 12` + Next `15 → 16`). |
| `@nestjs/core` | Moderate | Yes | Major (`12.7.6`) | `1117063` output element neutralization. Plan with NestJS `10 → 12` upgrade. |
| `@nestjs/common` / `file-type` | Moderate | Yes / No | Available (`file-type` patch) | ASF loop / ZIP bomb DoS in `file-type`. Uploads disabled in prod; review minor update carefully in dedicated PR. |
| `next` | Moderate | Yes | Major (`next@16.5.3`) | Transitive wrapper of `postcss` (`15.5.31` already resolved prior critical Next 14 CVEs). |
| `ajv` | Moderate | No | Available | `$data` ReDoS — unused with untrusted schemas. |
| `qs` | Moderate | No | Available | Query-string DoS/array-limit edge cases — monitor via planned upgrade. |

**Remediation Decision:** Track **NestJS 10 → 12** and **Next.js 15 → 16** as a dedicated post-beta upgrade project with full regression/E2E testing, **not** forced unreviewed upgrades right before launch.

---

## 3. Secrets Hygiene Audit
- **Tracked `.env` files:** `0` (`git ls-files` confirmed only `.env.example` templates are committed).
- **Source secret-pattern scan (`git grep`):** `0` hits across non-doc/non-test source files for Google API keys (`AIza...`), PEM private keys, GitHub tokens (`ghp_...`), Stripe live keys (`sk_live_...`), or AWS access keys (`AKIA...`).
- **Response & log redaction:** Recursive redaction active in `StructuredLoggerService`, `ErrorTrackerService`, `GlobalExceptionFilter`, `EvaluationService.sanitizeExecutionDetails()`, and `GeminiAiProvider` (`x-goog-api-key` header).

---

## 4. Rate-Limit Enforcement Audit
Global `APP_GUARD` = `ThrottlerGuard` (`120 req/min/IP` default):
- `GET /health`, `/health/live`, `/health/ready`: `@SkipThrottle()` (safe uptime probes)
- `POST /auth/register`, `POST /auth/organization/register`: `5/min`
- `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/resend-verification`: `5/min`
- `POST /auth/login`, `POST /auth/organization/login`, `POST /auth/verify-email`: `10/min`
- `POST /auth/refresh`: `20/min`
- `GET .../export/*.csv` (org + admin): `10/min`
- `POST /candidates/me/resume`: `15/min`
- `POST /organizations/:id/ai/*`: `20/min`
- `PUT /candidate/attempts/:attemptId/answers/:questionId` & `POST .../flag/:questionId`: `180/min` (prevents exam autosave disruption)

> Note: Production Render sits behind Cloudflare/Render proxy; ensure `TRUST_PROXY=true` is explicitly set in Render env vars so rate limits isolate per client IP rather than collapsing onto one proxy IP.

---

## 5. Prisma Migration Inventory (`11` Total)

| Migration | Purpose | Local `skillforge_e2e_test` | Staging Neon DB |
| :--- | :--- | :--- | :--- |
| `20261224082926_init` … `20261224101200_add_ai_usage_and_interviews` (8 migrations) | Core Phases 1–8 schema | Applied | Previously deployed (verify via `prisma migrate status`) |
| `20261228120000_add_stored_files` | Phase 15 private file metadata & scan tracking | Applied | **Pending deploy via `DIRECT_URL`** |
| `20261228130000_add_auth_action_tokens` | Stage 16.1 password-reset & email-verification tokens | Applied | **Pending deploy via `DIRECT_URL`** |
| `20261228140000_add_performance_indexes` | Stage 18.3 7 composite performance indexes | Applied | **Pending deploy via `DIRECT_URL`** |

---

## 6. Privacy & Data Retention Baseline
- **Password & Token Hygiene:** Passwords stored with Argon2id; refresh tokens, invitation tokens, password-reset tokens, and email-verification tokens stored strictly as SHA-256 hashes (single-use atomic claims).
- **Candidate Data Isolation:** Multi-tenant org membership guards + candidate ownership checks verified by Phase 17 E2E suites (`multi-tenant-isolation.spec.ts`, `auth-security.spec.ts`, `assessment-integrity.spec.ts`).
- **Sensitive Assessment Assets:** Answer keys and hidden test cases scrubbed before candidate API responses and recursively scrubbed in `EvaluationService.sanitizeExecutionDetails()`.
- **Retention Gaps (Policy/Operations):** Automated scheduled purge jobs for expired `RefreshToken`, `PasswordResetToken`, `EmailVerificationToken`, soft-deleted `StoredFile`, and aged `AuditLog` records are **not yet scheduled** — document retention policy (e.g., 30d expired tokens, 90d–1y logs) before general availability.
