# SkillForge AI — Known Limitations

1. **Judge0 CE Sandbox Not Provisioned:** Coding assessments safely return `BLOCKED` (`EXECUTION_PROVIDER_NOT_CONFIGURED`) until a real isolated Judge0 CE instance is deployed and configured via `JUDGE0_API_URL`.
2. **Email / SMTP Not Configured:** Organization/assessment invitations log via the development mail adapter (`devToken` returned only when `NODE_ENV !== 'production'`), and `POST /api/v1/auth/forgot-password` returns `501 Not Implemented`.
3. **Resume Object Storage & Malware Scanning:** Resume uploads use a development metadata adapter (`dev-storage://...`). Private S3/GCS storage with presigned URLs and antivirus/malware scanning must be configured before accepting real candidate resumes.
4. **Background Job Queue:** Evaluation jobs use PostgreSQL-backed leases + fenced completion + `recoverStaleJobs()` rather than Redis/BullMQ workers.
5. **Remaining Production Dependency Advisories:** `critical: 0` (Next.js upgraded to `15.5.31`, Zod upgraded to `^4.6.7`). `8 high` / `6 moderate` advisories remain in the NestJS 10 peer ecosystem / transitive deps and should be resolved in a planned NestJS 11 migration.
6. **Local QA Tooling Not Installed:** `docker`, `psql`, `pg_dump`, `pg_restore`, and `k6` are not installed on this Windows host.
7. **Playwright E2E Not Yet Executed:** `playwright.config.ts` and `tests/e2e/smoke.spec.ts` are created, but Playwright browsers are not installed/run locally yet.
