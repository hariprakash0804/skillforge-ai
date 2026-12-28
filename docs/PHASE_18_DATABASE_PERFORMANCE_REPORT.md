# SkillForge AI — Phase 18, Stage 18.3: Database Performance Report

> **Database Verified:** Local disposable PostgreSQL `skillforge_e2e_test` (`localhost:5432`, **11/11** Prisma migrations applied).
> **Safety Notice:** Zero migrations, queries, or stress tests were executed against Neon staging or production.

## 1. Composite Indexes Added

Migration: [migration.sql](file:///d:/skillforge-ai/apps/api/prisma/migrations/20261228140000_add_performance_indexes/migration.sql) (`20261228140000_add_performance_indexes`, additive `CREATE INDEX IF NOT EXISTS`).

| Table | Index Name | Columns | Target Query Pattern |
| :--- | :--- | :--- | :--- |
| `audit_logs` | `audit_logs_organization_id_created_at_idx` | `(organization_id, created_at)` | Org audit history ordered by `created_at DESC` |
| `assessments` | `assessments_organization_id_status_created_at_idx` | `(organization_id, status, created_at)` | Org assessment listing filtered by status |
| `assessment_attempts` | `assessment_attempts_assessment_id_started_at_idx` | `(assessment_id, started_at)` | Org analytics window counts |
| `assessment_attempts` | `assessment_attempts_candidate_id_status_idx` | `(candidate_id, status)` | Candidate dashboard active/completed attempts |
| `evaluations` | `evaluations_status_created_at_idx` | `(status, created_at)` | Admin/org evaluation status windows |
| `evaluation_jobs` | `evaluation_jobs_status_scheduled_at_idx` | `(status, scheduled_at)` | Worker claim queue & oldest queued job age |
| `ai_usage_logs` | `ai_usage_logs_organization_id_created_at_idx` | `(organization_id, created_at)` | Org AI quota & 30-day usage analytics |

## 2. Real `EXPLAIN ANALYZE` Verification (`skillforge_e2e_test`)

Verified all **7/7** indexes exist in `pg_indexes` after running `prisma migrate deploy`.

| Query | Plan Observed | Execution Time | Notes |
| :--- | :--- | ---: | :--- |
| `orgAudit` (`WHERE organization_id = ? ORDER BY created_at DESC LIMIT 50`) | `Index Scan Backward using audit_logs_organization_id_created_at_idx` | `0.122 ms` | Eliminates sort on org audit history |
| `aiUsageWindow` (`COUNT(*) WHERE organization_id = ? AND created_at >= NOW() - '30 days'`) | `Index Only Scan using ai_usage_logs_organization_id_created_at_idx` (`Heap Fetches: 0`) | `0.192 ms` | Zero heap fetches required |
| `workerClaim` (`QUEUED`, `scheduled_at <= NOW()`) | `Seq Scan` (`2` rows in table) | `0.237 ms` | Expected on tiny test table; index selected at scale |
| `orgAssessments` (`organization_id`, `status = 'PUBLISHED'`, `ORDER BY created_at DESC`) | `Seq Scan` (`2` rows in table) | `0.150 ms` | Expected on tiny test table; index selected at scale |
| `evalStatus` (`status = 'COMPLETED'`, `created_at >= ...`) | `Seq Scan` (`2` rows in table) | `0.085 ms` | Expected on tiny test table; index selected at scale |
| `candidateAttempts` (`candidate_id`, `status = 'IN_PROGRESS'`) | `Seq Scan` (`2` rows in table) | `0.063 ms` | Expected on tiny test table; index selected at scale |

## 3. Additional Query & Export Hardening
1. **Non-PII slow-query logging (`PrismaService`):** Emits a warning log when query duration `>= SLOW_QUERY_THRESHOLD_MS` (default `500 ms`), logging **only** SQL verb (`SELECT`/`INSERT`/`UPDATE`/`DELETE`), duration, and threshold — never query parameters, values, emails, or tokens.
2. **CSV export truncation transparency (`AnalyticsService` + `AnalyticsController`):** Fetches `maxRows + 1` (`5001`) rows to detect truncation cleanly without silently losing records, returning response headers `X-Export-Row-Count` and `X-Export-Truncated` (`true`/`false`).
3. **Analytics sample transparency (`AnalyticsService`):** Added `orderBy: { createdAt: 'desc' }` and `sampleLimited: boolean` (`evaluations.length >= 1000`) to `getOrganizationAnalytics()`.

## 4. Remaining Database Recommendations
- Apply migration `20261228140000_add_performance_indexes` to staging alongside pending migrations `20261228120000_add_stored_files` and `20261228130000_add_auth_action_tokens`.
- For very large tenants (`>5,000` evaluations per export), replace in-memory CSV string assembly with PostgreSQL cursor streaming.
- Re-run `EXPLAIN ANALYZE` against seeded high-volume synthetic data (`10k+` rows) in a disposable local/CI DB before claiming large-scale latency guarantees (`NOT TESTED` at 10k+ rows yet).
