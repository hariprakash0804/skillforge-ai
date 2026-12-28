# SkillForge AI — Final Known Limitations (Post-Phase 19)

**Date:** 2026-12-28

This document honestly lists every unverified external dependency, deferred upgrade, and operational limitation remaining at the end of Phase 19 so no feature is misrepresented as production-verified.

## 1. External Infrastructure Not Yet Provisioned (`NOT TESTED` Live)
1. **Cloudflare R2 / S3 Private Storage:** Adapters, SigV4 signing, quota safeguards, and metadata model exist locally, but no live private bucket has been provisioned or tested.
2. **ClamAV Malware Scanning (`clamd`):** Fail-closed scanner tested only against an ephemeral mock TCP server. Production resume uploads **must remain disabled** (`STORAGE_ALLOW_PRODUCTION_UPLOADS=false`) until a live, private ClamAV daemon is reachable.
3. **Judge0 CE Coding Sandbox:** Polling adapter, hidden-test scrubbing, and worker lease fencing are unit-tested; no isolated Judge0 CE instance is deployed. Coding questions remain **`BLOCKED`** when `JUDGE0_API_URL` is unset.
4. **Production SMTP Delivery:** Templates and token workflows are complete and unit-tested (`EMAIL_PROVIDER=mock` locally). Live SMTP delivery (SPF/DKIM/DMARC/bounce handling) is not yet verified against a real provider account.
5. **Live LLM Providers (Gemini / Ollama):** Provider-independent layer (`x-goog-api-key`, Zod validation, retry backoff, prompt-injection stripping) is unit-tested with mocks. Live Gemini/Ollama latency, quality, and quota behavior are not yet verified. Also, `AiAnswerEvaluator.evaluateShortAnswer()` currently uses a rubric keyword-overlap fallback with mandatory `needsHumanReview: true`.
6. **External Monitoring & Alert Webhooks:** `ALERT_WEBHOOK_URL`, `ERROR_TRACKING_WEBHOOK_URL`, and third-party uptime monitors are unconfigured (`log_only` default).
7. **PostgreSQL Backup/Restore Drill:** `pg_dump` / `pg_restore` scripts are implemented but untested live because PostgreSQL client binaries are absent on this Windows host.

## 2. Deployment & Configuration Follow-Ups
8. **Pending Staging Migrations:** `20261228120000_add_stored_files`, `20261228130000_add_auth_action_tokens`, and `20261228140000_add_performance_indexes` are applied locally (`skillforge_e2e_test`) but still pending on Neon staging (local `.env` only targets `localhost/skillforge_ai` and has `DIRECT_URL` unset).
9. **Cross-Site Refresh Cookie (`F-01`):** Verified live on `2026-12-28`: `GET https://skillforge-ai-omega-eight.vercel.app/api/v1/health/live` returned `HTTP 404` HTML (`x-request-id: NONE`), proving Vercel `API_PROXY_TARGET` is not yet configured. Render currently emits `SameSite=Lax` cookies while hosted separately on `onrender.com`. Set `API_PROXY_TARGET=https://skillforge-ai-4zq3.onrender.com` and `NEXT_PUBLIC_API_URL=/api/v1` on Vercel before beta login testing.
10. **Free-Tier Cold Start & Cross-Region DB RTT:** Live probe measured Render↔Neon `SELECT 1` latency at `347 ms` and `2.3–3.3 s` response times; free-tier Render services also sleep when idle.
11. **Live Staging Auth Flows (#1–#12):** `NOT VERIFIED` on staging until F-01 proxy, pending migrations, and SMTP (for reset/verify emails) are live.

## 3. Testing & Tooling Gaps
11. **`k6` Load Tests & Lighthouse CLI:** Both binaries are absent locally (`NOT TESTED`); run via CI or after local installation.
12. **High-Volume DB `EXPLAIN ANALYZE`:** Composite indexes were verified on a small local test dataset; re-run `EXPLAIN ANALYZE` at `10k+` rows before claiming large-scale latency SLAs.
13. **E2E Burst Run vs. Per-Spec CI:** Active `ThrottlerGuard` throttled rapid back-to-back specs sharing one API process during local burst runs (`22/41` passed before restarting API per spec; `41/41` pass per-spec, matching `.github/workflows/ci.yml`).
14. **Web `lint` Script Alignment:** `npm --workspace=@skillforge/web run lint` currently executes `tsc --noEmit`; dedicated ESLint script `npm --workspace=@skillforge/web run lint:eslint` (`next lint`) passed with `No ESLint warnings or errors` (note: Next.js warns `next lint` is deprecated in Next 16).

## 4. Deferred Dependency & Architecture Work
15. **Production Dependency Semver-Major Upgrades:** `0` Critical, **`8` High** (`body-parser`, `multer`, `js-yaml`, `lodash`, `postcss`, `@nestjs/config`, `@nestjs/platform-express`, `@nestjs/swagger`), and **`6` Moderate** advisories remain pending planned upgrades to **NestJS 12** and **Next.js 16**.
16. **In-Memory Metrics & Rate Limits:** `MetricsService` and `ThrottlerModule` storage are per-process in-memory. Horizontal multi-replica scaling requires Redis-backed throttling and shared telemetry (e.g., Prometheus/OpenTelemetry).
17. **Scheduled Data Retention Purge Jobs:** Automated cleanup jobs for expired tokens, soft-deleted files, and aged audit logs are not yet scheduled.
18. **Streaming CSV Export:** CSV exports cap at `5,000` rows in memory (now flagged via `X-Export-Truncated: true`). Large enterprise tenants will need cursor streaming.
