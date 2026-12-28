# SkillForge AI — Phase 17, Stage 17.1: E2E Test Infrastructure

**Date:** 2026-12-28  
**Scope:** Stage 17.1 ONLY (Playwright installation, browser setup, strict DB safety guards, isolated fixtures, synthetic PDF fixture, updated smoke test, npm scripts). Candidate/Org/Admin/Security E2E specs (Stages 17.2–17.8) have **not** been started.

---

## 1. Files Created / Modified
- **Dependencies & Scripts:** [package.json](file:///d:/skillforge-ai/package.json) (+ `package-lock.json`) — installed `@playwright/test` at monorepo root; added `e2e`, `e2e:ui`, `e2e:headed`, `e2e:report`.
- **Playwright Config:** [playwright.config.ts](file:///d:/skillforge-ai/playwright.config.ts) — Chromium desktop project, local frontend (`E2E_BASE_URL` / `http://127.0.0.1:3000`), configurable timeout (`E2E_TIMEOUT_MS`), CI retries (`2` in CI / `0` locally), `list` + `html` reporters, `screenshot: 'only-on-failure'`, `trace: 'retain-on-failure'`, `video: 'retain-on-failure'`.
- **Isolated E2E Fixtures:**
  - [env.ts](file:///d:/skillforge-ai/tests/e2e/fixtures/env.ts) — aborts unconditionally if `NODE_ENV=production`, `E2E_ENV=staging|production`, remote hosts (`neon.tech`, `onrender.com`, `supabase.co`, `rds.amazonaws.com`, `*.vercel.app`), or DB name lacks `_test` / `_e2e`. Never logs raw URLs, passwords, cookies, or JWTs.
  - [test-data.ts](file:///d:/skillforge-ai/tests/e2e/fixtures/test-data.ts) — uniquely prefixed synthetic run IDs, synthetic users (`e2e-<runId>-<label>@example.test`), runtime-generated random passwords, synthetic org slugs, and PDF fixture path helper.
  - [database.ts](file:///d:/skillforge-ai/tests/e2e/fixtures/database.ts) — lazy `PrismaClient` bound strictly to `getValidatedE2eDatabaseUrl()`; FK-safe scoped cleanup (`cleanupTrackedRecords` & `cleanupByRunId`) deleting **only** records from the current test run.
  - [api.ts](file:///d:/skillforge-ai/tests/e2e/fixtures/api.ts) — typed `E2eApiClient` wrapping `APIRequestContext` (register candidate/org, login, GET/POST/PATCH/PUT/DELETE) without printing tokens/cookies.
  - [auth.ts](file:///d:/skillforge-ai/tests/e2e/fixtures/auth.ts) — extended Playwright `test` / `expect` fixtures + `loginViaUi()`.
- **Synthetic File Fixture:** [sample-resume.pdf](file:///d:/skillforge-ai/tests/e2e/fixtures/files/sample-resume.pdf) — minimal harmless synthetic `%PDF-1.4` file (`"SkillForge AI Synthetic E2E Resume Fixture"`). Production uploads remain disabled/fail-closed while live ClamAV is unavailable.
- **Updated Smoke Spec:** [smoke.spec.ts](file:///d:/skillforge-ai/tests/e2e/smoke.spec.ts) — removed obsolete `/not configured/i` assertion; tests homepage links, `/login`, `/register`, `/forgot-password` form + client email validation + `"Back to sign in"` link (without assuming SMTP is operational), and unauthenticated redirect from `/admin/dashboard`.
- **Git Ignore:** [.gitignore](file:///d:/skillforge-ai/.gitignore) — added `playwright-report/`, `test-results/`, and `blob-report/`.

---

## 2. Database Safety Verification Output

Executed via `ts-node` against `tests/e2e/fixtures/env.ts`:
- `neon.tech` (`postgresql://u:p@ep-abc.neon.tech/skillforge_test`) → **BLOCKED**
- missing `_test`/`_e2e` (`postgresql://u:p@localhost:5432/skillforge_ai`) → **BLOCKED**
- `E2E_ENV=staging` → **BLOCKED**
- `postgresql://u:p@localhost:5432/skillforge_e2e_test` (`NODE_ENV=test`, `E2E_ENV=test`) → **ALLOWED**

---

## 3. Executed Commands & Verification Results

| Check | Status | Evidence |
| :--- | :---: | :--- |
| `npm install -D @playwright/test` | **PASS** | Added cleanly to root workspace (`package.json`, `package-lock.json`) |
| `npx playwright install chromium` | **PASS** | Downloaded Chrome for Testing `161.0.8219.4` (`chromium-1260`), FFmpeg `v1013`, Headless Shell `1260` |
| `npx playwright test --list` | **PASS** | `Total: 5 tests in 1 file` |
| E2E DB safety guard test | **PASS** | `neon.tech`, non-test DB name, and `E2E_ENV=staging` all hard-aborted |
| Playwright smoke suite (`smoke.spec.ts` vs local built Next.js) | **PASS** | **`5 passed (40.8s)`** in headless Chromium |
| Frontend Vitest (`npm run test --workspace=@skillforge/web`) | **PASS** | **`4/4` files, `11/11` tests** |
| Frontend `typecheck` & `typecheck:test` | **PASS** | Exit `0` |
| Frontend ESLint (`lint:eslint`) | **PASS** | `No ESLint warnings or errors` |
| Backend Jest (`npm run test --workspace=@skillforge/api`) | **PASS** | **`23/23` suites, `158/158` tests (`58.36s`)** |
| Live PostgreSQL E2E DB (`skillforge_e2e_test`) seeding & cleanup | **NOT TESTED** | Fixture code created; will be exercised starting Stage 17.2 against a dedicated disposable DB |
| Live SMTP / Judge0 / ClamAV / R2 | **NOT TESTED** | External infrastructure not provisioned in this environment |

---

## 4. Remaining Limitations & Honest Notes
- `apps/web/src/app/(auth)/forgot-password/page.tsx` still displays the pre-Stage-16.1 informational banner text while backend `POST /auth/forgot-password` and `POST /auth/reset-password` are already live in code (frontend reset-password & email-verification UI pages remain recorded as a Stage 16.1 follow-up).
- Existing `npm audit` baseline remains unchanged (`35` total advisories reported by npm across root dev + prod transitive deps; zero blind `npm audit fix --force` run).
- `tests/e2e/fixtures/database.ts` has not yet been executed against a live `skillforge_e2e_test` database — first live DB-backed E2E run starts in Stage 17.2.

---

## 5. How to Run Smoke Tests Locally (Windows PowerShell)
```powershell
npm run build:web
# Start Next.js in one terminal:
npm run start --workspace=@skillforge/web -- -p 3000 -H 127.0.0.1
# In a second terminal:
$env:E2E_BASE_URL = "http://127.0.0.1:3000"
$env:E2E_API_URL = "http://127.0.0.1:4000/api/v1"
$env:E2E_ENV = "test"
npm run e2e -- smoke.spec.ts
```
