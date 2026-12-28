# SkillForge AI — Phase 16: Live Integration Verification

**Date:** 2026-12-28  
**Current Completed Stage:** **Phase 16 Complete (Stages 16.1 Email, 16.2 Judge0, 16.3 AI — all local code/tests verified; live external providers recorded honestly as `NOT TESTED`).**

> **Integrity Notice:** Do **not** claim live SMTP, Judge0, or live LLM success without actual external service verification. All checks requiring external credentials or live services are recorded honestly as **`NOT TESTED`**.

---

## Stage 16.1 — Transactional Email & Auth Token Workflows

### Summary of Audit & Changes Applied
1. **Existing `EmailModule` audited (`apps/api/src/email/`):**
   - `nodemailer@^11.3.0` (0 advisories), `SmtpEmailProvider`, `MockEmailProvider`, `EmailService` with `buildSafeAppUrl()`, retry with exponential backoff (`MAX_SEND_RETRIES=2`), and 15-minute idempotency deduplication.
   - 6 responsive XSS-escaped HTML + plain-text templates (`organization_invitation`, `assessment_invitation`, `password_reset`, `email_verification`, `assessment_notification`, `membership_notification`).
   - `MockEmailProvider` logs redacted metadata only (`template`, `recipientDomain`, `subject`); zero tokens or URLs with tokens are ever logged.
2. **Secure password-reset token workflow implemented:**
   - Added `model PasswordResetToken` to [schema.prisma](file:///d:/skillforge-ai/apps/api/prisma/schema.prisma) + additive SQL migration [migration.sql](file:///d:/skillforge-ai/apps/api/prisma/migrations/20261228130000_add_auth_action_tokens/migration.sql).
   - `POST /api/v1/auth/forgot-password` (`@Public()`, `5/min` throttle) now returns an identical anti-enumeration `200 OK` message for known and unknown emails, invalidates prior unused reset tokens, stores only **SHA-256 hash** of a 32-byte `randomBytes(32).toString('base64url')` token (30-min TTL), logs `PASSWORD_RESET_REQUESTED` with **no token in metadata**, and dispatches email via `EmailService.sendPasswordReset()`.
   - `POST /api/v1/auth/reset-password` (`@Public()`, `5/min` throttle) performs an **atomic single-use claim** (`updateMany` where `usedAt IS NULL AND expiresAt > now`), updates `passwordHash` with Argon2id, **revokes all active refresh token sessions**, clears the refresh cookie, and logs `PASSWORD_RESET_COMPLETED`.
3. **Email verification workflow implemented:**
   - Added `model EmailVerificationToken` (24-hour TTL, SHA-256 `tokenHash`, atomic single-use claim).
   - `register()` and `registerOrganization()` now trigger non-blocking verification email generation (`issueEmailVerification`).
   - `POST /api/v1/auth/verify-email` (`@Public()`, `10/min` throttle) marks `user.isVerified = true` once per valid token and rejects expired/reused tokens.
   - `POST /api/v1/auth/resend-verification` (`@Public()`, `5/min` throttle) returns an identical anti-enumeration response and skips already-verified users.
   - Fixed `EmailService.sendEmailVerification()` idempotency key to use the unique `tokenId` so resends after requesting a new token are not incorrectly dropped as duplicates.
4. **SMTP provider error sanitization:**
   - Updated [smtp-email.provider.ts](file:///d:/skillforge-ai/apps/api/src/email/smtp-email.provider.ts) to redact long token-like strings (`24+` chars) and strip newlines from SMTP errors before logging or returning.
5. **Invitations verified (existing + preserved):**
   - `InvitationsService.createInvitation()` stores hashed tokens, omits `devToken` in production, and calls `EmailService.sendOrganizationInvitation()`.
   - `CandidateService.inviteCandidateToAssessment()` calls `EmailService.sendAssessmentInvitation()`.
   - Note: `EmailService` idempotency cache is in-memory per API instance (`15 min` TTL); for multi-replica deployments, back deduplication with PostgreSQL or Redis.

### Stage 16.1 Verification Matrix

| Check | Status | Evidence |
| :--- | :---: | :--- |
| Prisma schema validation (`DIRECT_URL` set) | **PASS** | `npm run prisma:validate` — schema valid |
| Prisma client generation (`v5.22.0`) | **PASS** | `npm run prisma:generate` |
| API TypeScript strict check (`tsc --noEmit`) | **PASS** | `npm run lint --workspace=@skillforge/api` |
| API unit tests (Jest) | **PASS** | **`23/23` suites, `154/154` tests** (incl. anti-enumeration, hash-only storage, no token in audit metadata, atomic single-use claim, concurrent replay rejection, refresh session revocation, verification resend `tokenId`) |
| API production build (`nest build`) | **PASS** | Exit `0` |
| Organization & assessment invitation email wiring | **PASS** | Unit-tested in `invitations.service.spec.ts`, `candidate.service.spec.ts`, `email.service.spec.ts` |
| Retry & idempotency logic | **PASS** | Unit-tested in `email.service.spec.ts` (exponential backoff, `ACCEPTED` vs `DELIVERED`, duplicate skip) |
| Live SMTP delivery with controlled accounts | **NOT TESTED** | Zero `EMAIL_*`/`SMTP_*` variables configured in local `apps/api/.env` (`EMAIL_PROVIDER=mock`) |
| Migration `20261228130000_add_auth_action_tokens` applied to staging Neon | **NOT TESTED** | Additive SQL file created; not yet run via `prisma migrate deploy` on staging |
| Live PostgreSQL integration test for reset/verify tokens | **NOT TESTED** | Pending migration deploy on local/staging DB |
| Web forgot-password UI wiring to new `reset-password` / `verify-email` endpoints | **NOT TESTED** | Backend endpoints complete; frontend form connection can be verified in Stage 17 E2E |

### Outstanding Stage 16.1 Follow-Up Tasks
1. **Apply migration `20261228130000_add_auth_action_tokens` to staging** (run `prisma migrate deploy` with Neon `DIRECT_URL`).
2. **Test password reset and email verification against the staging database** (verify hashed storage, single-use replay rejection, expiry, refresh-session revocation, and `isVerified` update).
3. **Complete frontend reset-password and email-verification pages and test their complete flows** (wire `/forgot-password`, reset-password token form, and email-verification / resend UI end-to-end).

### Zero-Cost SMTP Verification Steps (When Ready)
Use a free-tier SMTP provider (e.g., Brevo or Resend SMTP) or local Mailpit (`axllent/mailpit` Docker):
1. Configure `EMAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM_ADDRESS`, `APP_PUBLIC_URL` on Render/local env (never in `NEXT_PUBLIC_*`).
2. Trigger `POST /api/v1/auth/forgot-password` with a controlled test account.
3. Verify inbox delivery, single-use link reset, old refresh token revocation, and reuse rejection.
4. Repeat for `POST /api/v1/auth/resend-verification`, organization invitation, and candidate assessment invitation.

---

## Stage 16.2 — Judge0 CE Sandbox Audit & Verification

### Audit Findings & Hardening Applied
1. **No in-process code execution (`PASS`):** Regex scan across `apps/api/src/evaluation/*.ts` confirmed **0** occurrences of `child_process`, `exec(`, `spawn(`, `eval(`, `new Function`, or `vm.run`.
2. **Sandbox isolation & resource limits (`PASS` — mocked unit verification):**
   - `CodingEvaluationService` submits asynchronously (`wait=false`), enforces `enable_network: false`, `cpu_time_limit` (`0.5–10s`), `wall_time_limit` (`≤15s`), `memory_limit` (`32–512 MB`), `max_processes_and_or_threads: 64`, and a `100 KB` source-code ceiling.
   - Cached `GET /languages` availability check rejects unsupported languages before executing.
   - Reference blueprint [judge0-compose.yml.example](file:///d:/skillforge-ai/infrastructure/docker/judge0-compose.yml.example) uses an isolated `internal: true` bridge network, dedicated Postgres/Redis, CPU/memory limits, and `127.0.0.1:2358` binding.
3. **Hardening added in Stage 16.2:**
   - **Recursive candidate sanitization** ([evaluation.service.ts](file:///d:/skillforge-ai/apps/api/src/evaluation/evaluation.service.ts#L470-L501)): upgraded `sanitizeExecutionDetails()` from top-level-only filtering to recursive, case-insensitive scrubbing across nested objects/arrays (`input`, `expectedOutput`, `expected_output`, `stdin`, `stdout`, `stderr`, `compile_output`, `compileOutput`, `token`, `apiKey`, `authToken`, `authorization`, `secret`, `password`, `testCases`, `hiddenTestCases`).
   - **Stale-worker failure-path fencing** ([evaluation-worker.service.ts](file:///d:/skillforge-ai/apps/api/src/evaluation/evaluation-worker.service.ts#L358-L388)): the `catch` block now verifies `lockedBy === workerId` via `evaluationJob.updateMany` **before** setting `evaluation.status = FAILED`, preventing a timed-out worker from clobbering a recovered worker's state.
4. **Architectural note (intentional security design):** `EvaluationWorker` loads `q.testCases` from PostgreSQL server-side rather than from the candidate-facing `AssessmentAttempt.snapshot`, ensuring hidden test cases never enter candidate-accessible snapshots.
5. **Fail-safe BLOCKED status (`PASS`):** Local `apps/api/.env` has zero `JUDGE0_*` variables configured; coding evaluations safely return `EvaluationStatus.BLOCKED`, `needsHumanReview: true`, and `passed: null` (never falsely passing or failing a candidate).

### Stage 16.2 Verification Matrix

| Check | Status | Evidence |
| :--- | :---: | :--- |
| Unsafe in-process exec scan (`apps/api/src/evaluation/*.ts`) | **PASS** | `0` matches |
| Async submit (`wait=false`), polling, `enable_network: false`, limits, `X-Auth-Token` | **PASS** | `coding-evaluation.spec.ts` |
| Compile errors (early exit + `/box/` path sanitization), runtime errors, TLE | **PASS** | `coding-evaluation.spec.ts` |
| Unsupported languages (local & remote), >100 KB source, HTTP `429`/`503` retries, poll timeout, invalid token | **PASS** | `coding-evaluation.spec.ts` |
| Hidden test-case confidentiality & recursive nested key scrubbing | **PASS** | `coding-evaluation.spec.ts` + new test in `evaluation.spec.ts` |
| Worker lease claim, recovery, dead-lettering, completion & failure-path fencing | **PASS** | `evaluation.spec.ts` (new stale-worker failure test) |
| API `tsc --noEmit`, `src/evaluation` Jest (`2/2` suites, `22/22` tests), `nest build` | **PASS** | Exit `0` |
| Live isolated Judge0 CE sandbox execution (`javascript`, `typescript`, `python`, `java`, `c`, `cpp`) | **NOT TESTED** | `JUDGE0_API_URL` unconfigured; keep coding execution **`BLOCKED`** until an isolated Judge0 host is provisioned |
| Zero-cost note | **INFO** | Render free tier cannot safely host privileged Judge0 CE (`privileged: true`, 4–6 GB RAM); use an isolated self-hosted VPS/free-tier VM or keep coding execution explicitly `BLOCKED` |

---

## Stage 16.3 — AI Provider Audit & Verification

### Audit Findings & Hardening Applied
1. **Provider architecture (`PASS`):**
   - `AiProviderFactory` selects between `GeminiAiProvider`, `OllamaAiProvider`, and deterministic `MockAiProvider` via `AI_PROVIDER` (defaults to `mock`, zero mandatory paid APIs).
   - All three generative features (`generateQuestions()`, `generateAssessment()`, `analyzePerformance()`) invoke `provider.generate()` in JSON mode, validate output with **Zod schemas**, enforce per-organization daily quotas (`AiUsageService.enforceQuota()`), record usage in `AiUsageLog`, and mark outputs as drafts / requiring human review (`isDraft: true`, `requiresHumanReview: true`).
2. **Hardening applied in Stage 16.3:**
   - **Gemini API key moved out of URL query string** ([gemini-ai.provider.ts](file:///d:/skillforge-ai/apps/api/src/ai/providers/gemini-ai.provider.ts#L28-L35)): now sent in the `x-goog-api-key` header instead of `?key=...` to prevent key leakage in proxy/access logs.
   - **Prompt injection & error sanitization** ([ai.service.ts](file:///d:/skillforge-ai/apps/api/src/ai/ai.service.ts#L69-L170)): stripped ASCII control chars alongside `</?untrusted_*>` delimiters inside `wrapUntrustedInput()`; added `sanitizeErrorMessage()` redacting `?key=` and `AIza...` fragments before writing `AiUsageLog.errorMessage`; replaced raw Zod dump with concise `path: message` summary (max 5 issues).
   - **Retry backoff:** Added `150 ms` backoff delay before retrying a failed `provider.generate()` call.
   - **Explicit human oversight on analytics & short-answer grading:** Added `requiresHumanReview: true` to `analyzePerformance()` return payload, and updated [ai-answer-evaluator.service.ts](file:///d:/skillforge-ai/apps/api/src/evaluation/ai-answer-evaluator.service.ts#L39-L54) so **every non-empty short answer** scored by the rubric-overlap assistant unconditionally sets `needsHumanReview: true` and labels its rationale `[AI-RUBRIC-ASSIST/<provider>]`.
3. **Remaining mock-only evaluation logic documented honestly:**
   - **`AiAnswerEvaluator.evaluateShortAnswer()`** does **not** yet call `AiProviderFactory` / live Gemini or Ollama — it uses deterministic reference-term keyword overlap (`[AI-RUBRIC-ASSIST/<provider>]`) with mandatory `needsHumanReview: true`. Objective questions (MCQ single/multiple, true/false, exact short-answer) remain strictly deterministic (`ObjectiveGrader`).

### Stage 16.3 Verification Matrix

| Check | Status | Evidence |
| :--- | :---: | :--- |
| `AiProviderFactory` (`gemini`, `ollama`, `mock`) | **PASS** | `ai.spec.ts` |
| Structured JSON + Zod validation + malformed JSON rejection | **PASS** | `ai.spec.ts` |
| Quota enforcement before calling provider | **PASS** | `ai.spec.ts` |
| Retry with backoff & API-key redaction in `AiUsageLog.errorMessage` | **PASS** | New test in `ai.spec.ts` |
| Prompt injection delimiter + control-char stripping | **PASS** | New test in `ai.spec.ts` |
| Gemini `x-goog-api-key` header (no key in URL) | **PASS** | `gemini-ai.provider.ts` |
| Human review flags (`isDraft: true`, `requiresHumanReview: true`, `needsHumanReview: true`) | **PASS** | `ai.service.ts`, `ai-answer-evaluator.service.ts`, `ai.spec.ts` |
| API `tsc --noEmit`, `src/ai` + `src/evaluation` Jest (`3/3` suites, `31/31` tests), `nest build` | **PASS** | Exit `0` |
| Live Gemini API request (`GEMINI_API_KEY`) | **NOT TESTED** | `GEMINI_API_KEY` not configured in local `apps/api/.env` |
| Live Ollama local inference (`OLLAMA_BASE_URL`) | **NOT TESTED** | No local Ollama server verified running in this session |
| Live LLM short-answer evaluation wiring inside `AiAnswerEvaluator` | **NOT IMPLEMENTED** | Currently rubric keyword-overlap fallback with mandatory human review |

---

## Phase 15 Outstanding Limitations (Preserved Unchanged)
- Live Cloudflare R2 connectivity: **NOT TESTED**
- Live ClamAV `clamd` scanning: **NOT TESTED**
- Production uploads remain fail-closed (`STORAGE_ALLOW_PRODUCTION_UPLOADS=false`)
- Database backup/restore drill: **NOT TESTED** (`psql`/`pg_dump`/`pg_restore` not installed locally)
