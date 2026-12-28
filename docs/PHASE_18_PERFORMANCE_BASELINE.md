# SkillForge AI — Phase 18, Stage 18.1: Performance Baseline

> **Measurement Environment:** Local Windows host (`Node.js v20.15.1`), NestJS production build (`apps/api/dist/main.js`), Next.js production server (`next start`), disposable local PostgreSQL (`skillforge_e2e_test`, 10/10 Prisma migrations applied).
> **Safety Notice:** Zero traffic was sent to live Render (`onrender.com`), Vercel (`vercel.app`), or Neon (`neon.tech`) services. All records used synthetic run ID `perf-my72d2ha-3b96df` and were cleaned up after execution.
> **Date:** `2026-12-28T09:17:33.794Z`

## 1. Local Baseline Latency & Throughput Probe

Executed via real HTTP requests (`fetch`) from Node against `http://localhost:3000` (Next.js) and `http://localhost:4000/api/v1` (NestJS + real PostgreSQL), staying strictly inside production `ThrottlerGuard` limits.

| Endpoint / Flow | Requests | Errors | Error Rate | Throughput (RPS) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Classification |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `GET /` (Next.js homepage) | 20 | 0 | 0% | 105.71 | 9.15 | 12.86 | 12.86 | 12.86 | Local PASS |
| `GET /api/v1/health/live` | 30 | 0 | 0% | 399.49 | 2.27 | 3.52 | 7.24 | 7.24 | Local PASS |
| `GET /api/v1/health/ready` (DB `SELECT 1`) | 30 | 0 | 0% | 301.12 | 3.54 | 4.10 | 4.41 | 4.41 | Local PASS |
| `POST /api/v1/auth/login` (Argon2id) | 5 | 0 | 0% | 5.83 | 153.00 | 266.48 | 266.48 | 266.48 | Local PASS (CPU-bound by design) |
| `GET /api/v1/candidates/me/assessments` | 20 | 0 | 0% | 43.35 | 8.39 | 296.80 | 296.80 | 296.80 | Local PASS (cold-start tail) |
| `GET /api/v1/candidate/attempts/:id/questions` | 20 | 0 | 0% | 134.23 | 7.10 | 12.09 | 12.09 | 12.09 | Local PASS |
| `PUT /api/v1/candidate/attempts/:id/answers/:qId` | 20 | 0 | 0% | 93.82 | 10.55 | 13.19 | 13.19 | 13.19 | Local PASS |
| `POST /api/v1/candidate/attempts/:id/submit` | 1 | 0 | 0% | 90.52 | 11.05 | 11.05 | 11.05 | 11.05 | Local PASS |
| `POST /api/v1/attempts/:id/evaluate` (queue + grade) | 1 | 0 | 0% | 13.33 | 75.01 | 75.01 | 75.01 | 75.01 | Local PASS |
| `GET /api/v1/organizations/:id/analytics/overview` | 15 | 0 | 0% | 27.55 | 14.26 | 332.16 | 332.16 | 332.16 | Local PASS (cold-start tail) |
| `GET /api/v1/organizations/:id/analytics/export/evaluations.csv` | 5 | 0 | 0% | 74.14 | 11.38 | 23.11 | 23.11 | 23.11 | Local PASS (1-row synthetic dataset) |

### Key Observations (Local vs. Remote Expectations)
1. **Steady-state API reads/writes are fast locally:** `p50` is `2–14 ms` across health, assessments, questions, autosave, submission, analytics, and CSV endpoints.
2. **Cold tail on multi-query routes:** `GET /candidates/me/assessments` (`p95 = 296.80 ms`) and `GET /organizations/:id/analytics/overview` (`p95 = 332.16 ms`) exhibited initial query/pool warm-up spikes (`p50 = 8.39 ms` / `14.26 ms`). On free-tier Render + remote Neon PostgreSQL, expect higher round-trip latency and cold-start delays (`NOT TESTED` under load).
3. **Authentication is intentionally CPU-bound:** Argon2id password verification produced `p50 = 153 ms`, `p95 = 266.48 ms` (`5.83 RPS` single-threaded sequential). This is expected security behavior; brute-force rate limits (`10/min` login, `5/min` register) also prevent CPU exhaustion.
4. **Evaluation trigger runs inline grading:** `POST /attempts/:id/evaluate` took `75.01 ms` for a 1-question MCQ attempt. Larger coding assessments (when Judge0 is configured) will be bound by external sandbox latency and worker lease recovery.
5. **Small-dataset caveat:** CSV export (`11.38 ms` p50) and org analytics (`14.26 ms` p50) ran against a single synthetic org/evaluation; behavior at thousands of rows is analyzed structurally below.

## 2. Structural Component Audit

| Area | Current Implementation | Status | Identified Bottlenecks / Risks |
| :--- | :--- | :--- | :--- |
| **API Response Times** | Express + NestJS 10 + Prisma 5.22; Helmet + compression not explicitly enabled; `1mb` JSON limit | Audited | No response compression middleware observed for large JSON/CSV payloads; cold-start tail on parallel Prisma queries. |
| **Frontend Rendering & Bundles** | Next.js 15 production build (`36/36` static pages); shared JS `103 kB` | Audited | Heaviest routes are `/organizations/[id]/analytics` (`309 kB` First Load JS) and `/candidate/analytics` (`296 kB` First Load JS) due to Recharts bundles. Lighthouse CLI not installed locally (`NOT TESTED`). |
| **PostgreSQL Query Performance** | Single-column indexes on most FK/filter columns (`schema.prisma`) | Audited | Missing composite indexes for hot multi-column filters: `EvaluationJob(status, scheduledAt)`, `AiUsageLog(organizationId, createdAt)`, `AuditLog(organizationId, createdAt)`, `Assessment(organizationId, status, createdAt)`, `AssessmentAttempt(assessmentId, startedAt)`, `AssessmentAttempt(candidateId, status)`, `Evaluation(status, createdAt)`. |
| **Database Connection Usage** | Single `PrismaService` instance; `DATABASE_URL` pooled runtime + `DIRECT_URL` migrations | Audited | No slow-query logging threshold (`>500 ms` warnings) enabled on Prisma client events; no pool size override diagnostics. |
| **Worker Queue Processing** | PostgreSQL-backed `EvaluationWorker` with `5 min` lease duration and atomic `updateMany` claim + completion/failure lease fencing | Audited | Uses `worker-${process.pid}` (not unique across containers/hosts sharing PID 1 in Docker!). Multiple replicas could collide on `worker-1` unless a random suffix/hostname is appended. |
| **AI Provider Response Times** | `MockAiProvider` active locally (`AI_PROVIDER=mock`) | `NOT TESTED` (Live) | Live Gemini and Ollama latency, token usage, and timeout behavior are `NOT TESTED` because API keys / local Ollama are not configured. |
| **Authentication Operations** | Argon2id + JWT + rotating HTTP-only refresh cookie + atomic reuse detection | Audited | Intentionally CPU-bound (`153 ms` p50 locally). Concurrent login bursts on small free-tier CPUs (0.1–0.5 vCPU) can queue the event loop. |
| **Assessment Submission** | Transactional attempt status transition + server-authoritative timer | Audited | Fast locally (`11.05 ms`). High concurrent end-of-exam spikes not yet stress-tested with `k6`. |
| **CSV Export Performance** | `AnalyticsService.exportOrganizationEvaluationsCsv()` loads up to `take: 5000` joined rows into Node memory and concatenates a single string; `AdminService.exportOrganizationsCsv()` also `take: 5000` | Audited | At 5,000+ rows, in-memory joins + string building increase RSS pressure and silently truncate past 5,000 rows without warning header or streaming. |
| **Analytics Aggregation** | `AnalyticsService.getOrganizationAnalytics()` loads up to `take: 1000` rows into Node memory to compute average, pass/fail, and score histogram | Audited | Silently truncates organizations with `>1,000` evaluations in the selected window; SQL aggregation would eliminate row transfer and truncation. |

## 3. Environment Separation Matrix

| Metric Category | Local (`localhost` + `skillforge_e2e_test`) | CI (GitHub Actions `postgres:16-alpine`) | Staging / Production (Render + Vercel + Neon) |
| :--- | :--- | :--- | :--- |
| Baseline HTTP probe (11 endpoints) | **PASS** (real measured numbers above) | `NOT TESTED` | `NOT TESTED` (no uncontrolled load allowed) |
| `k6` load testing | `NOT TESTED` (`k6` binary absent) | `NOT TESTED` | `NOT TESTED` (safety-guarded) |
| Lighthouse / Web Vitals | `NOT TESTED` (`lighthouse` binary absent) | `NOT TESTED` | `NOT TESTED` |
| Live PostgreSQL `EXPLAIN ANALYZE` | Scheduled for Stage 18.3 | `NOT TESTED` | `NOT TESTED` |
| Live Gemini / Ollama / Judge0 latency | `NOT TESTED` (unconfigured) | `NOT TESTED` | `NOT TESTED` |

## 4. Prioritized Optimization Backlog (Inputs to Stages 18.3–18.8)
1. **P1 — Worker ID uniqueness (`EvaluationWorker`):** Append hostname/random UUID suffix to `worker-${process.pid}` so Docker containers running PID 1 can never spoof each other's lease ownership.
2. **P1 — Composite PostgreSQL indexes (`schema.prisma`):** Add additive indexes for worker claim, analytics windows, audit log listing, and assessment filtering (Stage 18.3).
3. **P1 — Global Exception Filter & Error Tracking Hook:** Centralize unhandled/HTTP exception logging with recursive redaction and safe response envelopes (Stages 18.4–18.5).
4. **P2 — Analytics SQL completeness & CSV truncation metadata:** Fix `take: 1000` silent truncation risk in `AnalyticsService` / add `X-Export-Truncated` header or pagination awareness for CSV exports (Stage 18.3).
5. **P2 — Enhanced Platform Monitoring:** Add DB latency, oldest queued job age, `MetricsService` snapshot, active threshold alerts, and subsystem readiness flags to `GET /api/v1/admin/monitoring` (Stage 18.6).
6. **P2 — Frontend Route Splitting (Recharts):** Evaluate dynamic imports / loading states on heavy analytics routes (`309 kB` / `296 kB` First Load JS) (Stage 18.8).
7. **P3 — Prisma slow-query event hook:** Log query duration warnings (`>500 ms`) without printing query parameter values or PII (Stages 18.3–18.4).
