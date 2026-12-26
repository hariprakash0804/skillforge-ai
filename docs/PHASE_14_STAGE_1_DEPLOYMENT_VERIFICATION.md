# SkillForge AI — Phase 14, Stage 1: Deployment Verification Report

**Date:** 2026-12-26  
**Local Runtime:** Windows (`v20.15.1` Node, `10.8.2` npm), local PostgreSQL service `postgresql-x64-19` (`skillforge_ai`)  
**CI / Docker Runtime:** `node:24-alpine` (Node 24 LTS)  
**Git HEAD:** `243c135` (Phase 13 Stages 1–6 & frontend QA fixes remain uncommitted locally)

> **Integrity statement:** No remote staging check is marked `PASS` unless it was actually executed against a live staging host. Checks requiring unprovided staging URLs or missing local CLIs are explicitly recorded as `BLOCKED` or `NOT TESTED`.

---

## 1. Local Build, Lint, Test & Schema Verification

| Check | Command Executed | Result | Evidence |
| :--- | :--- | :---: | :--- |
| Prisma schema validation | `npm run prisma:validate` | **PASS** | `The schema at prisma\schema.prisma is valid` |
| Prisma migration status (local DB) | `npx --workspace=@skillforge/api prisma migrate status` | **PASS** | `8 migrations found`, `Database schema is up to date!` (local `skillforge_ai` on `localhost:5432`) |
| Shared types build | `npm run build --workspace=@skillforge/shared-types` | **PASS** | Clean exit `0` |
| Validation package build | `npm run build --workspace=@skillforge/validation` | **PASS** | Clean exit `0` |
| API TypeScript strict check | `npm run lint --workspace=@skillforge/api` (`tsc --noEmit`) | **PASS** | Clean exit `0` |
| Web TypeScript strict check | `npm run typecheck --workspace=@skillforge/web` (`tsc --noEmit`) | **PASS** | Clean exit `0` |
| Web test TypeScript check | `npm run typecheck:test --workspace=@skillforge/web` (`tsc -p tsconfig.test.json --noEmit`) | **PASS** | Clean exit `0` (all prior 20 Vitest `TS2339` matcher errors resolved) |
| Web ESLint check | `npm run lint:eslint --workspace=@skillforge/web` (`next lint`) | **PASS** | `No ESLint warnings or errors` |
| Web unit tests | `npm run test --workspace=@skillforge/web` (`vitest run`) | **PASS** | `4/4` files, `11/11` tests passed |
| API production build | `npm run build:api` (`nest build`) | **PASS** | Clean exit `0` |
| Web production build | `npm run build:web` (`next build`) | **PASS** | `Compiled successfully in 12.8s`, `36/36` static pages, dynamic routes clean |
| API unit tests (prior Phase 13 Stage 6 run; no API source modified since) | `npm run test --workspace=@skillforge/api` (`jest`) | **PASS** | `21/21` suites, `125/125` tests passed |
| Live PostgreSQL integration test (prior Phase 13 Stage 6 run, local `skillforge_ai`) | `npx jest --config apps/api/jest.integration.config.json` | **PASS** | `1/1` suite, `2/2` tests passed |

### Applied Prisma Migrations Verified (8/8)
1. `20261224082926_init`
2. `20261224083840_add_auth_refresh_tokens`
3. `20261224085154_add_organizations_invitations_audit`
4. `20261224090036_add_assessments_and_questions`
5. `20261224090923_add_candidate_portal_and_attempts`
6. `20261224091557_add_evaluation_engine`
7. `20261224100500_add_evaluation_job_leases`
8. `20261224101200_add_ai_usage_and_interviews`

---

## 2. Deployment Configuration & Repository Audit

| Check | Target File(s) | Result | Evidence / Drift |
| :--- | :--- | :---: | :--- |
| Multi-stage non-root Dockerfiles | `infrastructure/docker/api.Dockerfile`, `web.Dockerfile` | **PASS** | Both use `node:24-alpine`, multi-stage builds, `USER node` |
| Production Compose internal DB isolation | `docker-compose.prod.yml` | **PASS** | Postgres has no published host port |
| Production Compose Phase 13 env coverage | `docker-compose.prod.yml` | **FAIL** | Omits `APP_PUBLIC_URL`, `TRUST_PROXY`, `EMAIL_*`, `SMTP_*`, `STORAGE_*`, `S3_*`, `CLAMAV_*`, `MALWARE_SCAN_REQUIRED`, `JUDGE0_AUTH_TOKEN`, `JUDGE0_TIMEOUT_MS`, `JUDGE0_POLL_TIMEOUT_MS`, `JUDGE0_MAX_RETRIES`, `ALERT_WEBHOOK_URL` |
| API Docker healthcheck endpoint | `infrastructure/docker/api.Dockerfile`, `docker-compose.prod.yml` | **FAIL** | Still probes `/api/v1/health` instead of `/api/v1/health/live` or `/api/v1/health/ready` |
| GitHub Actions CI Node baseline | `.github/workflows/ci.yml` | **PASS** | Pinned to Node `24` LTS, runs `npm ci`, shared builds, Prisma validate/generate, lint, API tests, API/Web builds, `npm audit --omit=dev --audit-level=critical`, Docker builds |
| GitHub Actions CI Web tests & ESLint | `.github/workflows/ci.yml` | **FAIL** | Missing `typecheck:test`, `lint:eslint`, and `vitest run` for `@skillforge/web` |
| GitHub Actions CD PR guard & GHCR publish | `.github/workflows/cd.yml` | **PASS** | Skips PRs, pushes versioned SHA + `latest` tags to `ghcr.io/<owner>/skillforge-{api,web}` |
| CD rollback semantics | `.github/workflows/cd.yml` | **FAIL** | `workflow_dispatch` with `image_tag` rebuilds HEAD and overwrites `:latest` instead of re-tagging an existing digest |
| Render / Vercel IaC files | `render.yaml`, `vercel.json` | **FAIL** | Neither file exists in repo |
| Git commit vs deployed main parity | `git status --short` | **FAIL** | Phase 13 (Stages 1–6) and QA fixes are uncommitted locally; remote `main` is still `243c135` |
| Secret & `.env` tracking | `git ls-files` | **PASS** | `0` tracked `.env`/`.pem`/`.key`/`uploads/` files |

---

## 3. Remote Staging Runtime Checks

Scan of `docs/*.md` for `onrender.com`, `vercel.app`, and `neon.tech` returned **0 matches**. No live staging URLs or remote credentials are stored in the repository.

| Check | Result | Reason / Blocker |
| :--- | :---: | :--- |
| Staging API `GET /api/v1/health` | **BLOCKED** | Staging Render API URL not provided in repo |
| Staging API `GET /api/v1/health/live` | **BLOCKED** | Staging API URL not provided; also requires Phase 13 commit deployed to `main` |
| Staging API `GET /api/v1/health/ready` | **BLOCKED** | Staging API URL not provided; also requires Phase 13 commit deployed to `main` |
| Staging Vercel frontend availability | **BLOCKED** | Staging Vercel URL not provided in repo |
| Live API-to-Neon DB connectivity & latency | **BLOCKED** | Neon staging connection string/host not available |
| Neon remote `prisma migrate status` | **BLOCKED** | No Neon staging credentials in session (do not run against prod) |
| Live CORS preflight (`OPTIONS`) & `credentials: true` | **BLOCKED** | Requires live Render + Vercel URLs |
| Cross-site `sf_refresh_token` cookie acceptance | **BLOCKED** | Requires live Render + Vercel URLs (expected to fail if separate eTLD+1 domains use `sameSite: 'lax'`) |
| HTTPS enforcement & live security headers (HSTS, `nosniff`, `DENY`) | **BLOCKED** | Requires live Render + Vercel URLs |
| Deployed commit SHA vs GitHub `main` (`243c135`) | **BLOCKED** | No Render/Vercel dashboard/API access or health SHA field yet |
| Graceful shutdown (`SIGTERM`) on Render | **NOT TESTED** | Verified in code (`app.enableShutdownHooks()` in `main.ts:42`), not tested on live Render |
| Rollback drill on Render / GHCR | **NOT TESTED** | No live staging access and no immutable re-tag workflow yet |

---

## 4. Local Tooling Limitations

| Tool / Check | Result | Reason |
| :--- | :---: | :--- |
| Local Docker build & `docker compose -f docker-compose.prod.yml up` | **NOT TESTED** | `docker` CLI is not installed on this Windows host |
| k6 load test suite (`infrastructure/load-tests/skillforge-k6.js`) | **NOT TESTED** | `k6` CLI is not installed and no live staging URL provided |
| `pg_dump` / `pg_restore` backup & restore verification scripts | **NOT TESTED** | `psql`, `pg_dump`, `pg_restore` are not installed on this Windows host |
| Interactive Playwright / Chrome DevTools browser QA | **NOT TESTED** | Playwright not installed; `chrome_devtools` MCP unavailable in session |

---

## 5. Exact Non-Destructive Commands to Run Once Staging URLs Are Provided

Replace `<API_URL>` (e.g., `https://your-api.onrender.com`) and `<WEB_URL>` (e.g., `https://your-app.vercel.app`). Run from PowerShell:

```powershell
# 1. API health, liveness, and readiness probes
Invoke-WebRequest -Uri "<API_URL>/api/v1/health" -Method GET | Select-Object StatusCode, Content
Invoke-WebRequest -Uri "<API_URL>/api/v1/health/live" -Method GET | Select-Object StatusCode, Content
Invoke-WebRequest -Uri "<API_URL>/api/v1/health/ready" -Method GET | Select-Object StatusCode, Content

# 2. Frontend availability & security headers
$web = Invoke-WebRequest -Uri "<WEB_URL>/" -Method HEAD
$web.StatusCode
$web.Headers['Strict-Transport-Security'], $web.Headers['X-Content-Type-Options'], $web.Headers['X-Frame-Options'], $web.Headers['Referrer-Policy']

# 3. API security headers & CORS preflight (non-destructive)
$api = Invoke-WebRequest -Uri "<API_URL>/api/v1/health" -Method GET
$api.Headers['Strict-Transport-Security'], $api.Headers['X-Content-Type-Options'], $api.Headers['X-Powered-By']

Invoke-WebRequest -Uri "<API_URL>/api/v1/auth/login" -Method OPTIONS -Headers @{
  "Origin" = "<WEB_URL>"
  "Access-Control-Request-Method" = "POST"
  "Access-Control-Request-Headers" = "content-type"
} | Select-Object StatusCode, @{N='ACA-Origin';E={$_.Headers['Access-Control-Allow-Origin']}}, @{N='ACA-Creds';E={$_.Headers['Access-Control-Allow-Credentials']}}

# 4. Read-only Neon migration status (run with a dedicated non-prod DIRECT_URL in shell env, never print the URL)
npx --workspace=@skillforge/api prisma migrate status
```

> **Reminder:** Never run `prisma migrate reset`, destructive integration tests, or k6 load tests against a production database.
