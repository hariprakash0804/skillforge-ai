# SkillForge AI — Controlled Production Beta Launch Checklist

- [x] Next.js upgraded to `15.5.31` (`critical` npm audit vulnerabilities = `0`)
- [x] Zod upgraded to `^4.6.7`
- [x] Dockerfiles & GitHub Actions CI standardized on **Node 24 LTS**
- [x] GHCR images built & published by GitHub Actions
- [x] Immediate access-token revocation on user suspension (`JwtAuthGuard`)
- [x] Fenced worker lease completion + unique `idempotencyKey` on evaluation jobs
- [x] Live PostgreSQL integration tests passing (unique constraints, cascades, concurrent lease race)
- [x] Formula-safe CSV exports & prompt-injection delimiters
- [ ] Provision production PostgreSQL with automated encrypted daily `pg_dump` backups & verified restore test
- [ ] Provision isolated Judge0 CE sandbox (`JUDGE0_API_URL`) and run E2E coding test
- [ ] Configure production SMTP provider (enable invitations + password reset tokens)
- [ ] Configure private S3-compatible bucket + malware scanning for candidate resumes
- [ ] Execute `tests/load/k6-smoke.js` against staging environment
- [ ] Execute Playwright E2E suite against staging environment
- [ ] Connect external error tracking (Sentry) and HTTP uptime monitoring
- [ ] Complete planned NestJS 11 upgrade PR to clear remaining 8 high / 6 moderate advisories
