# SkillForge AI — Production Security Checklist

## Verified Controls
- [x] Argon2id password hashing & generic login errors
- [x] HTTP-only, `SameSite=Lax`, forced `Secure` refresh cookies in production
- [x] Atomic refresh token rotation + reuse detection revoking all sessions
- [x] CSRF `Origin`/`Referer` validation on cookie-authenticated auth routes
- [x] Refresh token revocation when Super Admin suspends/deactivates a user
- [x] `OrgMembershipGuard` enforcing active org membership & org-specific role
- [x] `RolesGuard` enforcing `SUPER_ADMIN` on `/api/v1/admin/*`
- [x] Helmet security headers & explicit `1mb` JSON/urlencoded body size limits
- [x] Strict CORS origin allowlist (wildcards stripped)
- [x] Production startup fails safely if `DATABASE_URL`, `JWT_ACCESS_SECRET`, or `JWT_REFRESH_SECRET` are missing or identical
- [x] Parameterized Prisma queries (0 raw unsafe queries, 0 XSS sinks)
- [x] Sanitized candidate snapshots (no answer keys, explanations, or hidden test cases)
- [x] Server-authoritative exam timers & idempotent submissions
- [x] Evaluation job idempotency keys + fenced worker lease completion
- [x] Prompt-injection delimiter wrapping & Zod validation on all LLM JSON outputs
- [x] Formula-injection neutralization on all CSV exports

## Required Before Go-Live (Not Yet Provisioned)
- [ ] Upgrade `next` (`14.2.15`) to latest patched release after regression testing
- [ ] Provision isolated Judge0 CE sandbox (`JUDGE0_API_URL`) and run E2E coding execution tests
- [ ] Configure real SMTP/email provider (invitations & password reset)
- [ ] Configure private object storage (S3/GCS) with antivirus/malware scanning for candidate resumes
- [ ] Move background jobs to Redis/BullMQ or run scheduled `recoverStaleJobs()` sweep
- [ ] Add automated frontend Vitest + React Testing Library & Playwright E2E suites
- [ ] Add live PostgreSQL integration tests in CI (GitHub Actions)
- [ ] Revoke access tokens immediately via short TTL + optional token denylist/version column
