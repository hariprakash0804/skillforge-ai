# Phase 13 — Stage 3: Secure Judge0 Sandbox Integration & Evaluation Hardening

**Date:** 2026-12-26  
**Scope:** Hardened Judge0 CE execution adapter, async token polling, resource/network limits, hidden test confidentiality, worker lease fencing, and isolated deployment blueprint.

> **Operational Status:** **NOT LIVE-PROVISIONED.** No Judge0 CE sandbox host is currently deployed in this environment. When `JUDGE0_API_URL` is blank, coding evaluations safely return `EvaluationStatus.BLOCKED` with `needsHumanReview: true` and never execute untrusted code inside the NestJS API process.

## 1. Architecture & Code Changes
- **[apps/api/src/evaluation/coding-evaluation.service.ts](file:///d:/skillforge-ai/apps/api/src/evaluation/coding-evaluation.service.ts):**
  - Replaced blocking `wait=true` submissions with **async token submission (`wait=false`) + bounded exponential-backoff polling** (`GET /submissions/{token}?fields=...`), preventing proxy timeouts and duplicate execution.
  - Added support for self-hosted `X-Auth-Token` (`JUDGE0_AUTH_TOKEN`) alongside RapidAPI `X-RapidAPI-Key` (`JUDGE0_API_KEY`).
  - Enforced explicit sandbox limits on every submission: `enable_network: false`, `cpu_time_limit` (0.5–10s), `wall_time_limit` (≤15s), `memory_limit` (32–512 MB), `max_processes_and_or_threads: 64`.
  - Added **100 KB source-code size ceiling** (`SOURCE_TOO_LARGE`).
  - Added cached **`GET /languages` availability check** (`UNSUPPORTED_LANGUAGE_ON_PROVIDER`) + `checkAvailability()` helper.
  - Added **bounded retries with exponential backoff** strictly for transient `429`, `5xx`, and network/abort timeouts.
  - Added **early-exit on Compilation Error (status `6`)** so remaining test cases do not waste sandbox CPU.
  - Added aggregated **`statusCounts`** (`accepted`, `wrongAnswer`, `timeLimitExceeded`, `compileError`, `runtimeError`, `other`) and sanitized diagnostics for **visible** test cases only (stripping control chars and `/box/...` internal paths).
- **[apps/api/src/evaluation/evaluation.service.ts](file:///d:/skillforge-ai/apps/api/src/evaluation/evaluation.service.ts):**
  - Added defense-in-depth `sanitizeExecutionDetails()` stripping any raw `input`, `expectedOutput`, `stdin`, `stdout`, `stderr`, `compile_output`, `token`, `apiKey`, or `authToken` keys from candidate-facing responses (`includeOrgDetails === false`).
- **[.env.example](file:///d:/skillforge-ai/.env.example):** Documented `JUDGE0_AUTH_TOKEN`, `JUDGE0_TIMEOUT_MS`, `JUDGE0_POLL_TIMEOUT_MS`, and `JUDGE0_MAX_RETRIES`.
- **[infrastructure/docker/judge0-compose.yml.example](file:///d:/skillforge-ai/infrastructure/docker/judge0-compose.yml.example):** Reference isolated Judge0 CE Compose blueprint on a separate internal bridge network (`internal: true`), dedicated Postgres & Redis, CPU/memory limits, and localhost/private binding.

## 2. Worker Reliability & Lease Fencing (Verified Existing + Preserved)
- Atomic lease claim (`updateMany` where `status IN (QUEUED, FAILED)` and lease expired/null) prevents concurrent double-processing.
- Completion **lease-ownership fencing** verifies `lockedBy === workerId` and `leaseExpiresAt > now` inside the final transaction before persisting `QuestionEvaluation` / `Evaluation` / `AssessmentAttempt`.
- `recoverStaleJobs()` moves expired `RUNNING` jobs back to `QUEUED` or `DEAD_LETTER` when `attempts >= maxAttempts`.
- Stable idempotency key (`evaluation:${attemptId}`) enforced uniquely in PostgreSQL.

## 3. Database Migrations
None required. Existing `Evaluation`, `QuestionEvaluation`, and `EvaluationJob` schemas support all fields and `executionDetails` JSON.

## 4. Testing Summary
- **Mocked Judge0 unit suite** ([coding-evaluation.spec.ts](file:///d:/skillforge-ai/apps/api/src/evaluation/coding-evaluation.spec.ts)): Covers async submit + polling, `enable_network: false` + resource limits, `X-Auth-Token`, hidden test confidentiality, early-exit compile errors + path sanitization, runtime errors, TLE, unsupported languages (local & remote `/languages`), >100 KB source rejection, HTTP `429`/`503` retries, invalid token response, poll timeout, and `BLOCKED` mode.
- **Worker/lease/objective suite** ([evaluation.spec.ts](file:///d:/skillforge-ai/apps/api/src/evaluation/evaluation.spec.ts)): Covers objective grading, partial credit, lease claiming, stale recovery, dead-lettering, and stale-worker fencing.
- **Live Judge0 CE staging integration test:** **NOT TESTED** (no live Judge0 instance provisioned in this environment).

## 5. Required Before Enabling Coding Execution in Production
1. Provision an isolated Judge0 CE host/cluster using [judge0-compose.yml.example](file:///d:/skillforge-ai/infrastructure/docker/judge0-compose.yml.example) (never co-located in the API container).
2. Configure strong random passwords for Judge0 DB/Redis and set `X-Auth-Token` via `JUDGE0_AUTH_TOKEN`.
3. Restrict outbound network access from sandbox worker nodes and confirm `enable_network: false` in `judge0.conf`.
4. Set `JUDGE0_API_URL` and `JUDGE0_AUTH_TOKEN` on the SkillForge API service, then run end-to-end staging tests across JavaScript, TypeScript, Python, Java, C, and C++.
5. Monitor Judge0 queue depth, polling timeout rates, and `DEAD_LETTER` evaluation jobs.

## 6. Recommended Next Stage: **Stage 4 — Production Email Infrastructure, Private File Storage & Malware Scanning**
