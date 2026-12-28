# SkillForge AI — Phase 16: Live Integration Verification

**Date:** 2026-12-28  
**Current Completed Stage:** **Stage 16.1 (Email)** — stopping for review before Stage 16.2 (Judge0) and Stage 16.3 (AI).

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

## Stage 16.2 — Judge0 Sandbox (Pending Next)
Status: **NOT STARTED IN PHASE 16** (hardened adapter already exists from Phase 13 Stage 3; coding execution remains safely **`BLOCKED`** until an isolated Judge0 host is provisioned).

## Stage 16.3 — AI Providers (Pending After Stage 16.2)
Status: **NOT STARTED IN PHASE 16** (`gemini`, `ollama`, `mock` adapters already exist from Phase 7/7.1; full Phase 16 review pending).

---

## Phase 15 Outstanding Limitations (Preserved Unchanged)
- Live Cloudflare R2 connectivity: **NOT TESTED**
- Live ClamAV `clamd` scanning: **NOT TESTED**
- Production uploads remain fail-closed (`STORAGE_ALLOW_PRODUCTION_UPLOADS=false`)
- Database backup/restore drill: **NOT TESTED** (`psql`/`pg_dump`/`pg_restore` not installed locally)
