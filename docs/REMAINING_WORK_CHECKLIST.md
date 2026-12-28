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
- [ ] **16.1** Complete frontend reset-password and email-verification pages and test their complete flows — `PENDING`
- [ ] **16.1** Live SMTP delivery verification in staging — `EXTERNAL INFRA REQUIRED`
- [x] **16.2** Hardened Judge0 CE async polling adapter, limits, `enable_network: false`, hidden test confidentiality, worker lease fencing — `IMPLEMENTED`, `LOCALLY TESTED`
- [ ] **16.2** Live isolated Judge0 CE sandbox deployment & staging verification (keep `BLOCKED` until deployed) — `EXTERNAL INFRA REQUIRED`
- [x] **16.3** `AiModule` (`gemini`, `ollama`, `mock`), Zod output validation, retries, usage tracking, quotas — `IMPLEMENTED`, `LOCALLY TESTED`
- [ ] **16.3** Live Gemini / Ollama staging verification & prompt-injection regression review — `EXTERNAL INFRA REQUIRED`
- [x] **Deliverable:** `docs/PHASE_16_INTEGRATION_VERIFICATION.md` (Stage 16.1 recorded; Stages 16.2 & 16.3 pending)

## Phase 17 — End-to-End Testing (Playwright)
- [ ] Install & configure Playwright (`playwright.config.ts`)
- [ ] Candidate E2E workflow suite (11 journeys)
- [ ] Organization E2E workflow suite (12 journeys)
- [ ] Super Admin E2E workflow suite (8 journeys)
- [ ] Security E2E/API suite (RBAC, cross-tenant, IDOR, CSRF, token reuse, answer/test leakage, CSV formula injection, unauthorized file download)
- [ ] **Deliverable:** `docs/PHASE_17_E2E_TEST_REPORT.md`

## Phase 18 — Performance & Observability
- [x] **18.1** k6 load test script exists (`infrastructure/load-tests/skillforge-k6.js`) — `IMPLEMENTED`
- [ ] **18.1** Execute k6 suite against staging (`k6` binary not installed locally) & record real p50/p95/p99 measurements — `NOT TESTED`
- [x] **18.2** `ObservabilityModule` (JSON logger, secret redaction, request/correlation IDs, rolling metrics, alerting abstraction, `/health/live`, `/health/ready`) — `IMPLEMENTED`, `LOCALLY TESTED`
- [ ] **18.2** Live external alert webhook / uptime monitor verification — `EXTERNAL INFRA REQUIRED`
- [ ] **Deliverables:** `docs/PHASE_18_PERFORMANCE_REPORT.md`, `docs/PHASE_18_OBSERVABILITY_REPORT.md`

## Phase 19 — Final Security & Production Readiness
- [ ] Live non-destructive verification of staging URLs (HTTPS, CORS, headers, `SameSite` cookies, `/health/live`, `/health/ready`)
- [ ] Re-run `npm audit --omit=dev` & review all High/Moderate advisories (NestJS 10→12, Next 15→16)
- [ ] Review secrets, rate limits, migrations, privacy/retention
- [ ] **Deliverables:** `docs/PHASE_19_FINAL_SECURITY_AUDIT.md`, `docs/PHASE_19_PRODUCTION_READINESS_REPORT.md`, `docs/FINAL_KNOWN_LIMITATIONS.md`

## Phase 20 — Controlled Beta Launch
- [ ] Synthetic beta demo data / seed verification
- [ ] Onboarding, incident response, privacy/retention, and release documentation
- [ ] **Deliverables:** `docs/BETA_LAUNCH_CHECKLIST.md`, `docs/ORGANIZATION_USER_GUIDE.md`, `docs/CANDIDATE_USER_GUIDE.md`, `docs/INCIDENT_RESPONSE_GUIDE.md`, `docs/PRIVACY_AND_DATA_RETENTION_REVIEW.md`, `docs/FINAL_PROJECT_COMPLETION_REPORT.md`
