# SkillForge AI — Remaining Work Checklist (Phases 15–20)

**Date:** 2026-12-28  
**Git Base Commit:** `dc86e4a`  
**Live Frontend:** `https://skillforge-ai-omega-eight.vercel.app/`  
**Live Backend:** `https://skillforge-ai-4zq3.onrender.com/api/v1`

Status legend:
- `IMPLEMENTED` — code exists in repository
- `LOCALLY TESTED` — unit/build checks verified locally
- `STAGING TESTED` — verified against live Render/Vercel/Neon staging
- `PRODUCTION VERIFIED` — verified with production infrastructure/credentials
- `EXTERNAL INFRA REQUIRED` — requires provisioned external service/credentials

---

## Phase 15 — Private File Storage & Disaster Recovery
- [x] **15.1** Private local + S3/R2 SigV4 storage adapters, magic-byte validation, filename/header sanitization, randomized tenant keys (`apps/api/src/storage/`) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] **15.1** Wire `StorageService` into `CandidateController`/`CandidateService` with real multipart upload, `StoredFile` metadata model + additive SQL migration, SHA-256 duplicate handling, authorized candidate/org download endpoints, object deletion, and `AuditLog` tracking — `IMPLEMENTED`, `LOCALLY TESTED` (`23/23` suites, `146/146` tests)
- [ ] **15.1** Live S3/R2 private bucket provisioning & signed URL smoke test — `EXTERNAL INFRA REQUIRED`
- [x] **15.2** Fail-closed ClamAV TCP `INSTREAM` scanner (`clamav-scanner.service.ts`), `PENDING`/`SCANNING`/`CLEAN`/`INFECTED`/`FAILED` DB tracking, download gate, and ephemeral mock-TCP `clamd` unit tests (`clamav-scanner.spec.ts`) — `IMPLEMENTED`, `LOCALLY TESTED`
- [ ] **15.2** Live ClamAV `clamd` daemon verification — `EXTERNAL INFRA REQUIRED`
- [x] **15.3** `pg_dump` custom-format backup & disposable restore verification scripts (`infrastructure/scripts/`) with encryption + structured execution logs + core-table row counts — `IMPLEMENTED`
- [ ] **15.3** Live `pg_dump` / `pg_restore` drill against disposable DB (`pg_dump`/`pg_restore` not installed locally on Windows host) — `NOT TESTED` / `EXTERNAL INFRA REQUIRED`
- [x] **Deliverables:** `docs/PHASE_15_FILE_STORAGE_SECURITY_AUDIT.md`, `docs/PHASE_15_DATABASE_DISASTER_RECOVERY.md`

## Phase 16 — Live Integration Completion
- [x] **16.1** `EmailModule` (`nodemailer@^11.3.0`), SMTP + mock adapters, 6 responsive XSS-escaped templates, invitation email wiring, SMTP error redaction — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] **16.1** Backend password-reset token table + expiry + atomic single-use workflow (`POST /auth/forgot-password`, `POST /auth/reset-password`) — `IMPLEMENTED`, `LOCALLY TESTED` (`23/23` suites, `154/154` tests)
- [x] **16.1** Backend email verification token workflow (`POST /auth/verify-email`, `POST /auth/resend-verification`, `tokenId` idempotency) — `IMPLEMENTED`, `LOCALLY TESTED`
- [ ] **16.1** Apply migration `20261228130000_add_auth_action_tokens` to staging (`prisma migrate deploy` with Neon `DIRECT_URL`) — `PENDING`
- [ ] **16.1** Test password reset and email verification against the staging database — `PENDING`
- [x] **16.1** Complete frontend reset-password and email-verification pages (`/reset-password`, `/verify-email`, updated `/forgot-password` + backend link URL alignment + Vitest unit tests) — `IMPLEMENTED`, `LOCALLY TESTED`
- [ ] **16.1** Live SMTP delivery verification in staging — `EXTERNAL INFRA REQUIRED`
- [x] **16.2** Hardened Judge0 CE async polling adapter, limits, `enable_network: false`, recursive hidden-test/token scrubbing, worker lease recovery & failure-path fencing — `IMPLEMENTED`, `LOCALLY TESTED` (`2/2` suites, `22/22` tests)
- [ ] **16.2** Live isolated Judge0 CE sandbox deployment & staging verification (keep `BLOCKED` until deployed) — `EXTERNAL INFRA REQUIRED`
- [x] **16.3** `AiModule` (`gemini`, `ollama`, `mock`), `x-goog-api-key` header, Zod output validation, retry backoff, key redaction, prompt-injection stripping, mandatory human oversight — `IMPLEMENTED`, `LOCALLY TESTED` (`3/3` AI+eval suites, `31/31` tests)
- [ ] **16.3** Optional: wire live LLM provider into `AiAnswerEvaluator.evaluateShortAnswer()` (currently rubric keyword-overlap fallback with mandatory `needsHumanReview: true`) — `PENDING`
- [ ] **16.3** Live Gemini / Ollama staging verification — `EXTERNAL INFRA REQUIRED`
- [x] **Deliverable:** `docs/PHASE_16_INTEGRATION_VERIFICATION.md` (Stages 16.1, 16.2, and 16.3 complete)

## Phase 17 — End-to-End Testing (Playwright)
- [x] Install & configure Playwright (`playwright.config.ts`, Chromium `161.0.8219.4`, `e2e*` scripts, isolated fixtures, synthetic PDF, updated `smoke.spec.ts` `5/5` PASS) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] Candidate E2E workflow suite (Stage 17.2 — `tests/e2e/candidate.spec.ts`, `6/6` PASS vs disposable `skillforge_e2e_test`) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] Organization E2E workflow suite (Stage 17.3 — `tests/e2e/organization.spec.ts`, `5/5` PASS vs disposable `skillforge_e2e_test`) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] Super Admin E2E workflow suite (Stage 17.4 — `tests/e2e/admin.spec.ts`, `5/5` PASS vs disposable `skillforge_e2e_test`; also fixed P0 frontend double-refresh race bug!) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] Stage 17.5 Auth & Security E2E suite (`tests/e2e/auth-security.spec.ts`, `7/7` PASS; also fixed P0 refresh-token reuse rollback bug in `auth.service.ts`!) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] Stage 17.6 Multi-tenant isolation E2E suite (`tests/e2e/multi-tenant-isolation.spec.ts`, `4/4` PASS — Org A vs Org B + IDOR + UI) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] Stage 17.7 Assessment integrity E2E suite (`tests/e2e/assessment-integrity.spec.ts`, `4/4` PASS vs disposable `skillforge_e2e_test`) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] Stage 17.8 Frontend Quality E2E suite (`tests/e2e/frontend-quality.spec.ts`, `5/5` PASS + screenshots) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] GitHub Actions CI Playwright E2E + PostgreSQL integration job (Stage 17.9 — `.github/workflows/ci.yml`, isolated `postgres:16-alpine`, `skillforge_ci_test`) — `IMPLEMENTED` (pending push/run on GitHub Actions)
- [x] **Deliverables:** `docs/PHASE_17_TEST_PLAN.md`, `docs/PHASE_17_STAGE_1_INFRASTRUCTURE.md`, `docs/PHASE_17_E2E_TEST_REPORT.md` (Phase 17 complete!)

## Phase 18 — Performance Engineering & Observability
- [x] **18.1** Local sequential performance baseline probe (`11` endpoints, `0%` errors, real `p50`/`p95`/`p99`/`RPS`) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] **18.2** Upgraded k6 load test suite (`10` scenarios, `4` profiles, remote free-tier safety abort guard) — `IMPLEMENTED`
- [ ] **18.2** Execute k6 CLI suite against disposable local/CI stack (`k6` binary not installed locally) — `NOT TESTED`
- [x] **18.3** Additive composite DB indexes (`20261228140000_add_performance_indexes`), `EXPLAIN ANALYZE` on `skillforge_e2e_test`, non-PII slow-query logging (`>= 500 ms`), CSV/analytics truncation flags — `IMPLEMENTED`, `LOCALLY TESTED`
- [ ] **18.3** Apply migration `20261228140000_add_performance_indexes` to staging Neon DB (`DIRECT_URL`) — `PENDING`
- [x] **18.4** `ObservabilityModule` (JSON logger, secret redaction, request/correlation IDs, `inFlightRequests`/`slowRequestsOver1s`), unique `EvaluationWorker` ID (`hostname + pid + uuid8`) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] **18.5** `GlobalExceptionFilter` (`APP_FILTER`) + provider-independent `ErrorTrackerService` abstraction (safe `500` masking, redacted logging, optional webhook) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] **18.6** Separated `/health/live` vs `/health/ready` (`503` on DB down) + enriched `GET /admin/monitoring` (`databaseLatencyMs`, `oldestQueuedJobAgeSeconds`, `httpMetrics`, `alerting`, `subsystems`, `memoryMb`) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] **18.7** Alerting runbook (`ALERT_THRESHOLDS`, incident actions, rollback rules) — `IMPLEMENTED`
- [ ] **18.7** Live external alert/error webhook & uptime monitor verification (`ALERT_WEBHOOK_URL`, `ERROR_TRACKING_WEBHOOK_URL`) — `EXTERNAL INFRA REQUIRED`
- [x] **18.8** Dynamic-import Recharts code splitting (`/organizations/[id]/analytics`: `309 kB → 167 kB`, `/candidate/analytics`: `296 kB → 165 kB`) — `IMPLEMENTED`, `LOCALLY TESTED`
- [ ] **18.8** Lighthouse / Core Web Vitals run (`lighthouse` binary not installed locally) — `NOT TESTED`
- [x] **Deliverables:** `docs/PHASE_18_PERFORMANCE_BASELINE.md`, `docs/PHASE_18_K6_LOAD_TEST_REPORT.md`, `docs/PHASE_18_DATABASE_PERFORMANCE_REPORT.md`, `docs/PHASE_18_BACKEND_OBSERVABILITY.md`, `docs/PHASE_18_ERROR_TRACKING.md`, `docs/PHASE_18_HEALTH_MONITORING.md`, `docs/PHASE_18_ALERTING_RUNBOOK.md`, `docs/PHASE_18_FRONTEND_PERFORMANCE_REPORT.md`, `docs/PHASE_18_FINAL_REPORT.md` (Phase 18 complete locally!)

## Phase 19 — Final Security & Production Readiness
- [x] Live non-destructive verification of staging URLs (HTTPS, CORS, headers, `SameSite` cookies, `/health`, `/health/live`, `/health/ready`, unauth `401`) — `COMPLETED` (flagged **F-01** cross-site `SameSite=Lax` cookie!)
- [x] Re-run `npm audit --omit=dev` & review all High/Moderate advisories (`0` Critical, `8` High, `6` Moderate; documented semver-major NestJS 10→12, Next 15→16 plan) — `COMPLETED`
- [x] Review secrets (`0` tracked `.env`, `0` secret hits), rate limits, all 11 migrations inventory, privacy/retention baseline — `COMPLETED`
- [x] **Deliverables:** `docs/PHASE_19_FINAL_SECURITY_AUDIT.md`, `docs/PHASE_19_PRODUCTION_READINESS_REPORT.md`, `docs/FINAL_KNOWN_LIMITATIONS.md`
- [ ] Resolve F-01 on Vercel (`API_PROXY_TARGET` + `NEXT_PUBLIC_API_URL=/api/v1`) and deploy 3 pending migrations on Neon (`DIRECT_URL`) — `PENDING OPERATOR ACTION`

## Phase 20 — Controlled Beta Launch
- [x] Synthetic beta demo data / safe idempotent seed script (`apps/api/prisma/seed-beta-demo.ts`, verified `PROD_ABORT=true` + double-run idempotent on `skillforge_e2e_test`) — `IMPLEMENTED`, `LOCALLY TESTED`
- [x] Onboarding, launch strategy, incident response, privacy/retention, feedback/metrics, checklist, and final report documentation — `COMPLETED`
- [x] **Deliverables:** `docs/PHASE_20_BETA_LAUNCH_STRATEGY.md`, `docs/ORGANIZATION_USER_GUIDE.md`, `docs/CANDIDATE_USER_GUIDE.md`, `docs/PRIVACY_AND_DATA_RETENTION_REVIEW.md`, `docs/INCIDENT_RESPONSE_GUIDE.md`, `docs/BETA_FEEDBACK_AND_METRICS.md`, `docs/BETA_LAUNCH_CHECKLIST.md`, `docs/PHASE_20_FINAL_REPORT.md`
- [ ] Operator completes F-01 Vercel proxy env vars, Neon staging migrations (`120000`, `130000`, `140000`), `TRUST_PROXY=true`, and live staging auth verification — `BLOCKED / OPERATOR ACTION REQUIRED`
