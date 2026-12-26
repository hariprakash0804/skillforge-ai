# SkillForge AI — Phase 14, Stage 1: Staging Environment Audit

**Date:** 2026-12-26  
**Repository:** `D:\skillforge-ai`  
**Git HEAD:** `243c135` (`feat: add landing page with interactive previews, feature highlights, and FAQs`)  
**Audit Type:** Read-only staging configuration, deployment pipeline, database, and build verification (no new product features, no UI redesign, no destructive DB operations, no secrets printed).

---

## 1. Staging Architecture Overview

SkillForge AI is structured as an npm workspaces monorepo (`apps/web`, `apps/api`, `packages/*`):

- **Frontend (`@skillforge/web`):** Next.js `15.5.31` (App Router, React `18.3.1`, TypeScript strict, Tailwind CSS). Target staging host: **Vercel** (or GHCR container `ghcr.io/hariprakash0804/skillforge-web:latest`).
- **Backend (`@skillforge/api`):** NestJS `10.4.0` REST API with global prefix `/api/v1` (Swagger disabled in `NODE_ENV=production`). Target staging host: **Render** (or GHCR container `ghcr.io/hariprakash0804/skillforge-api:latest`).
- **Database:** PostgreSQL managed via Prisma ORM (`^5.19.1` in `apps/api/package.json`, `prisma` CLI) with 8 sequential migrations. Target staging database: **Neon PostgreSQL**.
- **Shared Packages:** `@skillforge/shared-types` and `@skillforge/validation` (Zod v4 env & pagination schemas).
- **CI/CD & Container Registry:** GitHub Actions (`.github/workflows/ci.yml` and `.github/workflows/cd.yml`) building multi-stage `node:24-alpine` non-root Docker images pushed to GHCR (`skillforge-api` and `skillforge-web`).
- **Optional / External Backing Services (not yet provisioned in staging):**
  - Judge0 CE isolated coding execution sandbox (`JUDGE0_API_URL` blank → safely returns `BLOCKED`).
  - Transactional SMTP email (`EMAIL_PROVIDER=mock` default).
  - S3/R2 private object storage + ClamAV malware scanning (`STORAGE_PROVIDER=local` default).
  - Redis (`REDIS_URL` present in `.env.example` and `docker-compose.yml` for future queue use; evaluation queue currently uses PostgreSQL leases).
  - External alerting webhook (`ALERT_WEBHOOK_URL` optional; structured log-only fallback).
  - AI providers (`AI_PROVIDER=mock` default; optional Gemini API / Ollama).

---

## 2. Executive Summary & Audit Status

| Domain | Status | Summary |
| :--- | :--- | :--- |
| Monorepo builds & type checks | **PASS** | Shared packages, API lint/build, Web typecheck/test-typecheck/ESLint/Vitest/build all pass locally |
| Secret hygiene & frontend env isolation | **PASS** | `0` tracked `.env`/`.pem`/`.key`/`uploads/` files; `NEXT_PUBLIC_API_URL` is the only frontend env var |
| Prisma schema & local migration status | **PASS** | Schema valid; 8/8 migrations applied cleanly against local `skillforge_ai` |
| Git / deployment parity (Phase 13 vs `main`) | **FAIL** | All Phase 13 (Stages 1–6) + ESLint/`tsconfig.test.json` changes are **uncommitted locally** (HEAD is `243c135`) |
| IaC & env template completeness | **FAIL** | Missing `render.yaml`, `vercel.json`, `apps/api/.env.example`, `apps/web/.env.example`; `docker-compose.prod.yml` omits Phase 13 env vars |
| Cross-site auth cookie readiness | **FAIL** | `auth.controller.ts` hardcodes `sameSite: 'lax'`, which breaks refresh cookies across separate `*.vercel.app` and `*.onrender.com` origins |
| Render `PORT` binding compatibility | **FAIL** | `apps/api/src/main.ts` reads `API_PORT` only (no fallback to Render's injected `PORT`) |
| Neon pooled/direct migration config | **FAIL** | `apps/api/prisma/schema.prisma` omits `directUrl = env("DIRECT_URL")` required for reliable `prisma migrate deploy` over Neon poolers |
| Environment schema validation coverage | **FAIL** | 15+ env vars referenced in `.env.example` or API code are absent from `packages/validation/src/index.ts` |
| CI test coverage parity | **FAIL** | `.github/workflows/ci.yml` does not run `@skillforge/web` `typecheck:test`, `lint:eslint`, or `vitest run` |
| Remote staging HTTP/CORS/TLS/SHA probes | **BLOCKED** | No live `*.onrender.com`, `*.vercel.app`, or `*.neon.tech` URLs exist in repo or docs |
| Local Docker / k6 / `pg_dump` CLI checks | **NOT TESTED** | `docker`, `psql`, `pg_dump`, `pg_restore`, `k6`, and Playwright are not installed on this Windows host |

---

## 3. Configuration Inconsistencies & Findings

### Finding 1 — [CRITICAL] Phase 13 Code & QA Fixes Are Uncommitted Locally
- **Status:** `FAIL`
- **Evidence:** `git log -3 --oneline` shows HEAD `243c135`. `git status --short` shows **35 modified files** and **18 untracked files/directories**, including:
  - Phase 13 Stage 1 security headers (`apps/web/next.config.js`, `packages/validation/src/index.ts`, `apps/api/src/main.ts`)
  - Phase 13 Stage 2 global `APP_GUARD` throttling & RBAC hardening (`apps/api/src/auth/guards/stage2-security.spec.ts`, controllers)
  - Phase 13 Stage 3 hardened Judge0 adapter (`apps/api/src/evaluation/coding-evaluation.service.ts`, `coding-evaluation.spec.ts`)
  - Phase 13 Stage 4 `EmailModule` + `nodemailer@^11.3.0` (`apps/api/src/email/`, `apps/api/package.json`)
  - Phase 13 Stage 5 `StorageModule` + DR scripts (`apps/api/src/storage/`, `infrastructure/scripts/`)
  - Phase 13 Stage 6 `ObservabilityModule` + `/health/live` & `/health/ready` + k6 suite (`apps/api/src/observability/`, `apps/api/src/health/`, `infrastructure/load-tests/`)
  - Frontend ESLint (`apps/web/.eslintrc.json`) and Vitest TS config (`apps/web/tsconfig.test.json`, `apps/web/src/test/vitest-jest-dom.d.ts`)
- **Impact:** Remote GitHub `main`, GHCR images, Render, and Vercel deployments are running pre-Phase-13 code and lack `/health/live`, `/health/ready`, global rate limiting, structured logging, SMTP, S3/ClamAV adapters, and security headers.
- **Remediation:** Review `git diff`, commit Phase 13 + QA remediation cleanly (ensuring no `.env`/secrets are staged), push to `main`, verify CI/CD passes, and redeploy staging.

### Finding 2 — [HIGH] Hardcoded `sameSite: 'lax'` Refresh Cookie Breaks Cross-Site Deployments
- **Status:** `FAIL`
- **File:** `apps/api/src/auth/auth.controller.ts` (`buildCookieOptions()`, lines 263–278)
- **Evidence:** Returns `{ httpOnly: true, secure, sameSite: 'lax', path: '/api/v1/auth' }`.
- **Impact:** Separate `*.vercel.app` and `*.onrender.com` hostnames are **cross-site** (different eTLD+1). Modern browsers block `SameSite=Lax` cookies on cross-site `fetch(..., { credentials: 'include' })` requests to `POST /api/v1/auth/refresh`, causing silent session expiration every 15 minutes.
- **Remediation:** Either:
  1. **(Preferred)** Attach a shared parent custom domain (e.g., `app.<domain>` + `api.<domain>`) and set `COOKIE_DOMAIN=.<domain>`, keeping `SameSite=lax`; **or**
  2. Add an env-validated `COOKIE_SAME_SITE` (`lax` | `none`) option forcing `secure: true` when `none` alongside the existing `assertTrustedOrigin` CSRF check.

### Finding 3 — [HIGH] `apps/api/src/main.ts` Ignores Render's Injected `PORT` Variable
- **Status:** `FAIL`
- **File:** `apps/api/src/main.ts` (line 32)
- **Evidence:** `const port = configService.get<number>('API_PORT') ?? 4000;` (zero references to `process.env.PORT`).
- **Impact:** Render Web Services inject `PORT` (commonly `10000`) and probe that port during deploy health checks. Unless `API_PORT` is explicitly duplicated to match Render's `PORT`, startup probes can fail or time out.
- **Remediation:** Explicitly set `API_PORT` in Render env vars to match the configured port **now**, and update `main.ts` to read `configService.get<number>('API_PORT') ?? Number(process.env.PORT) ?? 4000` in a dedicated remediation commit.

### Finding 4 — [HIGH] Missing `directUrl` in Prisma Schema for Neon PostgreSQL
- **Status:** `FAIL`
- **File:** `apps/api/prisma/schema.prisma` (lines 5–8)
- **Evidence:**
  ```prisma
  datasource db {
    provider = "postgresql"
    url      = env("DATABASE_URL")
  }
  ```
- **Impact:** Neon pooled connection strings (`-pooler.` / PgBouncer transaction mode) can cause `prisma migrate deploy` advisory-lock hangs or failures unless a direct (non-pooled) URL is configured via `directUrl = env("DIRECT_URL")`.
- **Remediation:** Add `directUrl = env("DIRECT_URL")` to `schema.prisma` (and validate `DIRECT_URL` in `apiEnvSchema`) before running automated migrations against Neon staging, or explicitly use the direct Neon URL when executing `prisma migrate deploy`.

### Finding 5 — [HIGH] Missing IaC Configs & Per-App `.env.example` Files
- **Status:** `FAIL`
- **Evidence:** Checked root and app directories:
  - `render.yaml`: **missing**
  - `vercel.json`: **missing**
  - `apps/api/.env.example`: **missing**
  - `apps/web/.env.example`: **missing**
  - `.env.example` (root): present (72 lines)
- **Impact:** Render build/start commands, health check path, Vercel root directory (`apps/web`), and required per-service env vars are not codified in Git, enabling silent configuration drift between dashboard settings and the repo.
- **Remediation:** Add `render.yaml`, `vercel.json` (or document exact dashboard settings in Git), `apps/api/.env.example`, and `apps/web/.env.example`.

### Finding 6 — [HIGH] Unvalidated Environment Variables in `packages/validation/src/index.ts`
- **Status:** `FAIL`
- **Evidence:** Cross-referencing `packages/validation/src/index.ts` against `.env.example` and recursive `configService.get` scans in `apps/api/src` shows the following vars are referenced but **not** validated by `apiEnvSchema`:
  - `JUDGE0_API_URL`, `JUDGE0_AUTH_TOKEN`, `JUDGE0_API_KEY`, `JUDGE0_TIMEOUT_MS`, `JUDGE0_POLL_TIMEOUT_MS`, `JUDGE0_MAX_RETRIES`
  - `TRUST_PROXY`
  - `AI_PROVIDER`, `AI_TIMEOUT_MS`, `AI_ORG_DAILY_LIMIT`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL`
  - `DIRECT_URL` (once added for Neon), `REDIS_URL`, `AI_SERVICE_URL`
- **Impact:** Malformed values (e.g., typo in `TRUST_PROXY`, non-URL `JUDGE0_API_URL`, invalid integer timeout) fail silently or at request time instead of failing fast at startup.
- **Remediation:** Extend `apiEnvSchema` with explicit types, defaults, and `.superRefine()` rules for production readiness (see `docs/PHASE_14_STAGE_1_ENVIRONMENT_MATRIX.md`).

### Finding 7 — [MEDIUM] Dockerfile & Compose Healthcheck / Env Drift
- **Status:** `FAIL`
- **Files:** `infrastructure/docker/api.Dockerfile` (lines 60–61), `docker-compose.prod.yml` (lines 27–54)
- **Evidence:**
  - Both probe `http://127.0.0.1:4000/api/v1/health` instead of separating liveness (`/api/v1/health/live`) from readiness (`/api/v1/health/ready`).
  - `docker-compose.prod.yml` omits Phase 13 Stage 3–6 env vars (`APP_PUBLIC_URL`, `TRUST_PROXY`, `EMAIL_PROVIDER`, `SMTP_*`, `EMAIL_FROM_*`, `STORAGE_PROVIDER`, `S3_*`, `CLAMAV_*`, `MALWARE_SCAN_REQUIRED`, `JUDGE0_AUTH_TOKEN`, `JUDGE0_TIMEOUT_MS`, `JUDGE0_POLL_TIMEOUT_MS`, `JUDGE0_MAX_RETRIES`, `ALERT_WEBHOOK_URL`).
  - `infrastructure/docker/api.Dockerfile` does not run `prisma migrate deploy` automatically (must be executed as a pre-traffic release step).
- **Remediation:** Update healthcheck paths to `/api/v1/health/ready` (or `/api/v1/health/live` for container restart policies so transient DB blips do not cause restart loops) and add optional Phase 13 env pass-throughs to `docker-compose.prod.yml`.

### Finding 8 — [MEDIUM] CI Pipeline Missing Web Lint & Unit Test Steps
- **Status:** `FAIL`
- **File:** `.github/workflows/ci.yml`
- **Evidence:** Runs `npm run lint` (which runs `tsc --noEmit` only for both API and Web) and `npm run test` (which runs Jest for `@skillforge/api` only). It does **not** run:
  - `npm run typecheck:test --workspace=@skillforge/web`
  - `npm run lint:eslint --workspace=@skillforge/web`
  - `npm run test --workspace=@skillforge/web` (`vitest run`)
- **Impact:** Regressions in frontend ESLint rules, Vitest test types, or React component tests can merge to `main` and deploy unblocked.
- **Remediation:** Add those three commands to `.github/workflows/ci.yml`.

### Finding 9 — [MEDIUM] Node.js Version Drift (Local vs CI/Docker)
- **Status:** `PASS` (with risk noted)
- **Evidence:**
  - `.github/workflows/ci.yml`, `api.Dockerfile`, `web.Dockerfile`: **Node `24` LTS** (`node:24-alpine`).
  - Root `package.json`: `"engines": { "node": ">=20.0.0", "npm": ">=10.0.0" }`.
  - Local Windows host: **`v20.15.1`**, npm **`10.8.2`**.
- **Impact:** Minor local/CI drift; also blocks upgrading dev-only `vitest@2.1.8` (`ERR_REQUIRE_ESM` on Node 20.15.1). Note Node 20 reached EOL in April 2026.
- **Remediation:** Upgrade local dev Node to `24 LTS`, tighten root `package.json` `engines.node` to `>=22.0.0` (or `>=24.0.0`), and pin `.nvmrc` / Render / Vercel Node runtime to `24`.

### Finding 10 — [LOW] Type Definition Drift & Dependency Advisories
- **Status:** `PASS` (tracked risk)
- **Evidence:**
  - `apps/api/package.json` installs `"nodemailer": "^11.3.0"` (0 advisories) alongside `"@types/nodemailer": "^6.4.17"`.
  - Per `docs/PHASE_13_STAGE_1_AUDIT.md`, `npm audit --omit=dev` has `critical: 0`, `high: 8`, `moderate: 6`, `low: 0` (`total: 14` — all 8 High require breaking NestJS 12 / Next.js 16 major upgrades).
  - Dev-only: 3 critical advisories in `vitest@2.1.8` (`tinypool`, `vite`), blocked locally by Node `v20.15.1`.
  - `apps/api/src/main.ts` Swagger version string is `0.2.0` while `package.json` is `0.1.0` (cosmetic; Swagger is disabled in production).
- **Remediation:** Align `@types/nodemailer` (or remove if nodemailer v11 ships types) and schedule NestJS/Next.js major upgrades on a dedicated branch.

### Finding 11 — [INFO] CD Workflow Tags `latest` on `workflow_dispatch` Rollback
- **Status:** `PASS` (operational warning)
- **File:** `.github/workflows/cd.yml` (lines 38–59)
- **Evidence:** Passing `inputs.image_tag` to `workflow_dispatch` rebuilds from current HEAD and pushes **both** the specified tag **and** `:latest` — it does not re-tag an existing immutable GHCR SHA image.
- **Impact:** Using `workflow_dispatch` with an older SHA input could overwrite an immutable image tag with newer code.
- **Remediation:** Split image rollback into a dedicated re-tag / Render deploy-hook workflow that references an existing GHCR digest or commit SHA without rebuilding.

---

## 4. Remaining Risks

1. **No live staging verification yet:** Render, Vercel, and Neon URLs were not present in the repository or docs; real network behavior (TLS, CORS preflight, cookie acceptance, Neon pooling latency, deployed commit SHA) remains **BLOCKED** pending staging URLs.
2. **External services remain unprovisioned:** Judge0 CE, SMTP, S3/R2, ClamAV, and alerting webhooks are implemented as hardened adapters with safe fallbacks, not live verified infrastructure.
3. **Production dependency advisories (8 High, 6 Moderate):** Acceptable only for controlled staging/internal testing; schedule coordinated NestJS/Next.js major upgrades before general availability.
4. **Access-token suspension window:** Short-lived JWT access tokens (15m default) remain valid until expiry unless a token-version / denylist lookup is added on every request (previously noted in Phase 9/13).

---

## 5. Remediation Steps (Ordered Before Phase 14 Stage 2)

1. **Confirm & share staging URLs / hosting setup** (Render API URL, Vercel Web URL, custom domain plan, Neon branch type — pooled vs direct).
2. **Fix deployment blockers in one small focused commit:**
   - Add `COOKIE_SAME_SITE` support in `auth.controller.ts` (or confirm shared custom domain with `COOKIE_DOMAIN`).
   - Add `process.env.PORT` fallback in `apps/api/src/main.ts`.
   - Add `directUrl = env("DIRECT_URL")` in `apps/api/prisma/schema.prisma`.
   - Extend `packages/validation/src/index.ts` for Judge0, AI, `TRUST_PROXY`, and `DIRECT_URL`.
   - Update `infrastructure/docker/api.Dockerfile` and `docker-compose.prod.yml` healthchecks & Phase 13 env vars.
   - Add `typecheck:test`, `lint:eslint`, and `vitest run` to `.github/workflows/ci.yml`.
   - Add `render.yaml`, `vercel.json` (optional if using dashboard), `apps/api/.env.example`, and `apps/web/.env.example`.
3. **Commit and push all Phase 13 + Stage 1 remediation changes to GitHub `main`**; verify GitHub Actions CI & CD workflows pass and GHCR images publish.
4. **Verify live staging endpoints** (see exact commands in `docs/PHASE_14_STAGE_1_DEPLOYMENT_VERIFICATION.md`).

---

## 6. Go / No-Go Recommendation for Phase 14 Stage 2

**RECOMMENDATION: NO-GO (Conditional Hold)**

Do **not** proceed to Phase 14 Stage 2 (live infrastructure integration & end-to-end staging testing) until:
1. All uncommitted Phase 13 changes are committed, pushed to `main`, and deployed to staging (eliminating code/deploy drift).
2. Staging URLs (Render API, Vercel Web, Neon direct/pooled DB) are confirmed and reachable for non-destructive verification.
3. The cross-site cookie (`SameSite=lax` vs `SameSite=none`/shared domain), Render `PORT`, and Neon `directUrl` items are explicitly configured.
