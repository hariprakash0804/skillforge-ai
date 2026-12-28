# SkillForge AI — Phase 20: Controlled Beta Launch Strategy

**Date:** 2026-12-28  
**Launch Scope:** Controlled pilot (**NOT** unrestricted public GA)  
**Target Scale:** **2–3 partner organizations** | **10–20 candidates** | synthetic or explicitly consented pilot data only.

## 1. Product Scope for Controlled Beta

### Enabled & Supported in Beta
- Candidate and organization authentication (`/login`, `/register`, `/organization/login`, `/organization/register`, `/forgot-password`, `/reset-password`, `/verify-email` once staging migrations + proxy are applied).
- Multi-tenant organization management, RBAC (`ORGANIZATION_ADMIN`, `RECRUITER`, `CANDIDATE`), team member invitations.
- Question bank CRUD (`MCQ_SINGLE`, `MCQ_MULTIPLE`, `TRUE_FALSE`, `SHORT_ANSWER`; `CODING` authoring only).
- Assessment creation, preview, publishing, and immutable attempt snapshots.
- Candidate portal, instructions, timer enforcement, autosave, flagging, submission.
- Deterministic automated grading for objective questions (`MCQ_SINGLE`, `MCQ_MULTIPLE`, `TRUE_FALSE`, normalized `SHORT_ANSWER` exact match).
- AI question/assessment/performance tools in **mock mode** (human review required before publishing).
- Organization and candidate analytics dashboards + CSV export (up to 5,000 rows, flagged via `X-Export-Truncated`).
- Super Admin dashboard, user/org suspension, and `GET /api/v1/admin/monitoring`.

### Explicitly Disabled / Excluded from Beta
- **Resume uploads in production** (`STORAGE_ALLOW_PRODUCTION_UPLOADS=false` — fail-closed until live R2 + ClamAV are provisioned).
- **Automated coding execution** (Judge0 CE not provisioned — coding submissions report `BLOCKED`).
- **Live transactional email delivery guarantees** (`EMAIL_PROVIDER=mock` until verified SMTP provider is configured).
- **High-volume stress workloads / SLAs** (free-tier Render cold starts & `347 ms` Render↔Neon DB RTT).

## 2. Target Organizations & Eligibility Criteria
- Early-adopter engineering teams willing to evaluate **non-coding / MCQ technical screenings** first.
- Must agree to synthetic or explicitly consented candidate data only (no sensitive personal documents/resumes during beta).
- Comfortable with manual invite-link sharing if SMTP is not yet live.
- Willing to attend a brief feedback review after 1–2 assessments.

## 3. Onboarding Process
- **Organizations:** Share [ORGANIZATION_USER_GUIDE.md](file:///d:/skillforge-ai/docs/ORGANIZATION_USER_GUIDE.md), provision organization via `/organization/register`, confirm admin role and first published assessment, optionally run `seed:beta-demo` only on a disposable sandbox database.
- **Candidates:** Share [CANDIDATE_USER_GUIDE.md](file:///d:/skillforge-ai/docs/CANDIDATE_USER_GUIDE.md), clearly disclose beta status, timer rules, disabled resume uploads, and coding sandbox limitations prior to starting.

## 4. Support & Feedback Process
- Primary support channel: direct operator contact via `/contact` or designated pilot Slack/email channel.
- Collect `requestId` from any user-facing error banner for immediate log correlation without exposing candidate PII.
- Weekly structured feedback collection aligned with [BETA_FEEDBACK_AND_METRICS.md](file:///d:/skillforge-ai/docs/BETA_FEEDBACK_AND_METRICS.md).

## 5. Beta Success, Rollback & Exit Criteria
- **Success criteria:** ≥ 2 organizations publish ≥ 1 real/pilot assessment; ≥ 10 candidates complete submission cleanly; `0` tenant-isolation or security incidents; `< 2%` submission error rate.
- **Rollback triggers:** Any cross-tenant data leak, auth/session bypass, persistent `5xx` outage (`>= 2%` error rate), or failed database readiness (`/health/ready` returning `503`).
- **Exit to GA prerequisites:** Resolve F-01 proxy & pending migrations, provision live SMTP, R2+ClamAV, Judge0 CE, automated encrypted backups + restore drill, live monitoring/alert webhooks, and upgrade NestJS `10 → 12` / Next.js `15 → 16`.
