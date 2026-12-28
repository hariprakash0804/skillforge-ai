# SkillForge AI — Privacy, Consent & Data Retention Review (Beta)

**Date:** 2026-12-28  
> **Disclaimer:** This is an engineering and operational privacy review, **not legal advice**. Legal counsel must review Terms of Service, Privacy Policy, DPAs, and regional requirements (e.g., GDPR, India DPDP Act, CCPA) before unrestricted public launch.

## 1. Data Inventory & Protection Controls

| Data Category | Storage / Table | Protection Controls | Beta Exposure / Gap |
| :--- | :--- | :--- | :--- |
| User identity & credentials | `users` | Argon2id password hash; generic login errors; soft-status suspension | No automated self-service GDPR account-deletion/erasure workflow UI yet |
| Auth & action tokens | `refresh_tokens`, `password_reset_tokens`, `email_verification_tokens` | SHA-256 hash only; HTTP-only `Secure` cookie; atomic rotation/single-use | Scheduled purge job for expired tokens not yet automated |
| Candidate profiles & resumes | `candidate_profiles`, `stored_files` | Owner/tenant-scoped access; fail-closed ClamAV gate | **Production resume uploads disabled** (`STORAGE_ALLOW_PRODUCTION_UPLOADS=false`) |
| Assessment responses & scores | `assessment_attempts`, `candidate_answers`, `evaluations`, `question_evaluations` | Tenant-isolated; answer keys & hidden tests scrubbed from candidate APIs | Manual operator export/deletion only |
| AI usage & interviews | `ai_usage_logs`, `interview_sessions`, `interview_messages`, `interview_feedback` | Mock mode default; prompt-injection control-char stripping; Gemini key in header | Review third-party LLM data-processing terms before enabling live Gemini API with real candidate data |
| Audit logs | `audit_logs` | Organization-scoped; tracks status/role/file events | No automated retention archival/TTL job yet |

## 2. Organization Access & Candidate Consent
- **Tenant Isolation:** Organization A cannot view Organization B's members, assessments, evaluations, or candidate resumes (verified by Phase 17 E2E `multi-tenant-isolation.spec.ts`).
- **Missing Consent Checkpoints (Action Required Before GA):**
  1. Explicit **candidate consent checkbox** during beta registration/assessment start acknowledging automated grading, AI-assisted evaluation (if enabled), and retention period.
  2. Explicit **Data Processing Addendum (DPA)** for partner organizations uploading real candidate emails.
  3. **Self-service data export & erasure request** workflow (manual operator process only during beta).

## 3. Third-Party Subprocessors (Current / Planned)
- **Active in Staging:** Vercel (frontend hosting), Render (API hosting), Neon PostgreSQL (database hosting), Cloudflare (edge proxy in front of Render).
- **Optional / Not Yet Active in Beta:** Cloudflare R2 (storage), SMTP provider (transactional email), Google Gemini API (optional AI provider), Judge0 CE (code execution), external webhook monitoring.

## 4. Recommended Beta Retention Policy (Manual Until Automated Jobs Built)
- **Expired auth/reset/verify tokens:** Purge every `30 days`.
- **Synthetic beta demo data:** Purge upon beta completion.
- **Real/consented pilot candidate records:** Retain strictly for pilot duration (e.g., `90 days` post-pilot) unless an organization/candidate requests earlier deletion.
- **Audit logs:** Retain `180–365 days` (no raw passwords, tokens, or candidate answer bodies stored).
