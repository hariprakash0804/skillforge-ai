# SkillForge AI — Phase 17: End-to-End Test Plan & Repository Audit

**Date:** 2026-12-28  
**Git Base Commit:** `dc86e4a` (plus uncommitted Phases 15–16 changes)  
**Scope:** Stages 17.1–17.10 (Audit, Playwright Infrastructure, Candidate, Organization, Super Admin, Auth/Security, Multi-Tenant Isolation, Assessment Integrity, Frontend Quality, CI/CD, Final Verification).

> **Database Safety Rule (Mandatory):** All E2E and PostgreSQL integration tests **MUST** target a dedicated, disposable local or CI PostgreSQL database whose name contains `_test` (e.g., `skillforge_e2e_test` / `skillforge_ci_test`). **NEVER** point `DATABASE_URL`, `DIRECT_URL`, or Playwright suites at Neon staging or production databases.

> **Honest Integration Boundary:** Without provisioned live external services, tests run against `EMAIL_PROVIDER=mock`, `STORAGE_PROVIDER=local` (production uploads remain fail-closed when scanning is unavailable), `AI_PROVIDER=mock`, and blank `JUDGE0_API_URL` (explicitly asserting `EvaluationStatus.BLOCKED`). Live SMTP, Judge0 CE, ClamAV, and Cloudflare R2 remain classified as **`NOT TESTED`** until verified against real staging infrastructure.

---

## 1. Repository Test Audit (Current Baseline)

| Layer | Config / Location | Current Coverage | Status |
| :--- | :--- | :--- | :---: |
| API Unit Tests (Jest) | `apps/api/package.json` (`rootDir: src`) | **23 suites, 154 tests** (Auth, RBAC, Orgs, Invitations, Questions, Assessments, Candidate, Storage, ClamAV TCP mock, Email, Judge0 mock, Evaluation worker/leases, AI, Analytics, Admin, Health, Observability, Env validation) | **PASS** (last run Stage 16.1 + targeted Stage 16.2/16.3 runs) |
| API Live DB Integration (Jest) | [jest.integration.config.json](file:///d:/skillforge-ai/apps/api/jest.integration.config.json) → `apps/api/test/integration/db.integration.spec.ts` | **1 suite, 2 tests** (unique email, token cascade, org/member constraint, atomic evaluation job lease claim race) | **IMPLEMENTED** (needs re-run after 2 new Phase 15/16 migrations!) |
| Frontend Unit Tests (Vitest) | [vitest.config.mts](file:///d:/skillforge-ai/apps/web/vitest.config.mts) | **4 files, 11 tests** (`auth-ui`, `question-editor`, `login-page`, `organization-auth`) | **PASS** (Phase 14 remediation) |
| Playwright E2E | [playwright.config.ts](file:///d:/skillforge-ai/playwright.config.ts) → `tests/e2e/smoke.spec.ts` | **1 minimal file, 3 smoke assertions**; **`@playwright/test` NOT installed** in `package.json`/`node_modules` | **NOT INSTALLED / NOT TESTED** |
| Load Testing (k6) | `infrastructure/load-tests/skillforge-k6.js`, `tests/load/k6-smoke.js` | Scripts exist; `k6` CLI not installed locally | **NOT TESTED** |
| CI Pipeline | [.github/workflows/ci.yml](file:///d:/skillforge-ai/.github/workflows/ci.yml) | Node 24 LTS: shared builds, Prisma validate/generate, API/Web typechecks, Web ESLint, API Jest, Web Vitest, API/Web builds, `npm audit --audit-level=critical`, Docker builds. **Missing:** live Postgres integration tests & Playwright E2E job | **PARTIAL** |

### Inventory Audited
- **Frontend routes (`apps/web/src/app/**/page.tsx`):** **59 routes** across public marketing (12), auth/invitation (6), candidate portal (11), organization workspace + AI suite (21), interviews (4), super admin (3), and unauthorized/root (2).
- **Backend controllers (`apps/api/src/**/*.controller.ts`):** **12 controllers** (`admin`, `ai`, `analytics`, `assessments`, `auth`, `candidates`, `evaluation`, `health`, `interviews`, `invitations`, `organizations`, `questions`).
- **Prisma migrations (`apps/api/prisma/migrations/`):** **10 sequential migrations**, including 2 new additive migrations not yet applied to staging:
  - `20261228120000_add_stored_files` (Phase 15 `StoredFile` + `FileScanStatus`)
  - `20261228130000_add_auth_action_tokens` (Phase 16.1 `PasswordResetToken` + `EmailVerificationToken`)
- **Drift detected in existing smoke spec:** [smoke.spec.ts](file:///d:/skillforge-ai/tests/e2e/smoke.spec.ts) line 15 asserts `/not configured/i` on `/forgot-password`, which predates the Stage 16.1 backend password-reset token workflow (frontend reset/verify UI pages remain a Stage 16.1 follow-up task).

---

## 2. Missing E2E Coverage Identified
1. Zero installed Playwright runtime, browser binaries, fixtures, seeding, cleanup, or auth helpers.
2. Zero candidate end-to-end journeys (registration → verification → login → profile → resume upload/download/delete → invite → exam → autosave → server timer → idempotent submit → evaluation → result).
3. Zero organization end-to-end journeys (org register/login → settings → recruiter invite → member role management → question CRUD → assessment create/publish/snapshot → candidate invite → progress → evaluation review/override → analytics → CSV export).
4. Zero Super Admin end-to-end journeys (login → org/user mgmt → suspension → audit logs → queue/AI/Judge0/health monitoring).
5. Zero automated cross-browser auth/security E2E suite (expired/missing/invalid JWT, refresh rotation/reuse, logout, password reset session revocation, suspended user/member, CSRF `Origin` rejection, rate limiting, same-site proxy cookie path).
6. Zero live 2-organization multi-tenant isolation E2E/API suite (Org A vs Org B across users, assessments, candidates, files, attempts, IDOR).
7. Zero frontend quality Playwright suite (responsive viewports, dark/light theme persistence, keyboard focus, accessible labels, reduced motion, empty/error/loading states, screenshots).
8. Zero GitHub Actions E2E job using an ephemeral PostgreSQL service container.

---

## 3. Target Playwright & Test Infrastructure Architecture (Stage 17.1)

```text
playwright.config.ts               # Multi-project config (chromium desktop + mobile), trace/screenshot on failure, CI reporters
tests/e2e/
  fixtures/
    env.ts                         # Enforces safe *_test DB check & test-only base URLs (never logs secrets/tokens/cookies)
    db.ts                          # Prisma client wrapper against dedicated E2E DB + deterministic FK-safe cleanup
    seed.ts                        # Synthetic 2-org fixture builder (Org A/B admins, recruiters, candidates, Super Admin, published assessments, PDF fixture)
    api.ts                         # Typed APIRequestContext helpers (login, register, Bearer header, CSRF Origin, cleanup)
    files/sample-resume.pdf        # Tiny synthetic valid PDF (%PDF-1.7)
  smoke.spec.ts                    # Public landing, auth redirects, health checks
  candidate.spec.ts                # Stage 17.2
  organization.spec.ts             # Stage 17.3
  admin.spec.ts                    # Stage 17.4
  auth-security.spec.ts            # Stage 17.5
  multi-tenant-isolation.spec.ts   # Stage 17.6
  assessment-integrity.spec.ts     # Stage 17.7
  frontend-quality.spec.ts         # Stage 17.8 (responsive, theme, a11y, screenshots)
```

### Dedicated Test Database Guardrail
- `tests/e2e/fixtures/env.ts` **aborts immediately** unless `E2E_DATABASE_URL` (or `DATABASE_URL`) contains `_test` or `_e2e` and does **not** match `neon.tech`!
- Each suite seeds uniquely prefixed synthetic records (`e2e-<runId>-*@example.test`) and deletes only its own records in `afterAll()` (FK-safe order), enabling safe reruns locally on Windows and deterministically in GitHub Actions.
- **No secrets, cookies, or JWTs printed** in test logs, console output, or Markdown reports.

### Windows & CI Execution Strategy
- **Local Windows:** Developer starts a local PostgreSQL DB (`skillforge_e2e_test`), runs `prisma migrate deploy`, starts API (`PORT=4000`, `NODE_ENV=test`, `EMAIL_PROVIDER=mock`, `STORAGE_PROVIDER=local`, `MALWARE_SCAN_REQUIRED=false`, `AI_PROVIDER=mock`, blank `JUDGE0_API_URL`) and Web (`NEXT_PUBLIC_API_URL=http://127.0.0.1:4000/api/v1`), then runs `npx playwright test`.
- **GitHub Actions CI (`ci.yml`):** Dedicated `e2e` job with `postgres:16-alpine` service container, test-only secrets generated inline in job env, `prisma migrate deploy`, Chromium install with deps, artifact upload (`playwright-report/`, `test-results/`) on failure only, and **no automatic deployment**.

---

## 4. Stage-by-Stage Test Matrix (Stages 17.2–17.8)

| Stage | Spec File | Key Assertions |
| :--- | :--- | :--- |
| **17.2 Candidate Workflows** | `candidate.spec.ts` | Register, email verify (API token from test DB), login, logout, password reset flow, profile update, synthetic PDF upload/status/download/delete, accept assessment invite, instructions, question navigation, autosave, server timer enforcement, idempotent submit, evaluation status (`BLOCKED` for coding when Judge0 unset), result viewing |
| **17.3 Organization Workflows** | `organization.spec.ts` | Org register & login, org settings update, recruiter invite & accept, role/member management, recruiter permission boundaries, question create/edit, assessment create/publish (immutable snapshot check), candidate invite, progress list, evaluation review & score override, analytics dashboard, CSV export download & auth |
| **17.4 Super Admin Workflows** | `admin.spec.ts` | Super Admin login, org list/suspend/reactivate, user list/suspend/reactivate, self-delete `403` protection, audit log review, evaluation queue monitoring, AI usage monitoring, Judge0 unconfigured monitoring, `/health`, `/health/live`, `/health/ready`; verify non-admins receive `403` |
| **17.5 Auth & Security** | `auth-security.spec.ts` | Missing/invalid/expired JWT (`401`), refresh rotation & reuse revocation, logout cookie clearing, password reset revoking active refresh tokens, suspended user/member rejection, role-change enforcement, CSRF untrusted `Origin` rejection (`403`), rate limit `429` on brute-force auth calls, session persistence, same-site cookie proxy check via Next.js rewrite |
| **17.6 Multi-Tenant Isolation** | `multi-tenant-isolation.spec.ts` | Two orgs (`Org A`, `Org B`), each with admin + recruiter + candidate: cross-org user/assessment/candidate/resume download denial (`403`/`404`), recruiter blocked from admin endpoints, candidate blocked from other candidate attempts (`403`), ID tampering rejected across UI & direct API |
| **17.7 Assessment Integrity** | `assessment-integrity.spec.ts` | Snapshot immutability after publishing, server-authoritative timer vs tampered client clock, autosave + concurrent optimistic-lock `409`, duplicate submit idempotency, post-expiry answer rejection, unique evaluation job idempotency, lease recovery & stale-worker rejection, candidate answer-key / hidden test-case stripping (recursive) |
| **17.8 Frontend Quality** | `frontend-quality.spec.ts` | Route navigation, form validation errors, loading/error/empty states, desktop (`1440×900`) & mobile (`390×844`) responsive overflow checks, dark/light theme persistence, keyboard Tab navigation, accessible labels, `prefers-reduced-motion`, screenshots of critical flows |

---

## 5. Stage 17.9 & 17.10 Verification Checklist
- **Stage 17.9 (CI/CD):** Add `e2e` job to `.github/workflows/ci.yml` with isolated `postgres:16-alpine` service, `prisma migrate deploy`, test-only env vars, Playwright trace/screenshot artifacts on failure, and zero deploy side effects.
- **Stage 17.10 (Final Verification):** Execute all 10 required checks (API Jest, Web Vitest, API `tsc`, Web `tsc`/`typecheck:test`, API lint, Web ESLint, API build, Web build, PostgreSQL integration tests, Playwright E2E suite), classify every result as `PASS` / `FAIL` / `NOT TESTED`, and write `docs/PHASE_17_E2E_TEST_REPORT.md`.

---

## 6. Stage 17.1 Readiness & Approval Needed
- **Ready to implement next:** Stage 17.1 test infrastructure (`@playwright/test` devDependency, upgraded `playwright.config.ts`, `tests/e2e/fixtures/{env,db,seed,api}.ts`, synthetic PDF fixture, and updated `smoke.spec.ts`).
- **Environment note:** Installing Playwright browser binaries (`npx playwright install chromium`) requires outbound network access on Windows. Local PostgreSQL service access will be checked when running Stage 17.1 DB-backed fixtures.
