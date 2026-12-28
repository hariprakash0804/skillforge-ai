# SkillForge AI — Phase 18, Stage 18.2: k6 Load Testing Suite & Report

## 1. Execution Status Summary

| Tool / Suite | Status | Notes |
| :--- | :--- | :--- |
| `infrastructure/load-tests/skillforge-k6.js` | **READY** | Upgraded to cover all 10 scenarios, 4 load profiles, custom trends/rates, and remote safety abort guard. |
| `infrastructure/load-tests/README.md` | **UPDATED** | Documents profiles, thresholds, assumptions, and safety rules. |
| Local `k6` CLI execution | **`NOT TESTED`** | `k6` binary is not installed on this Windows host (verified via command lookup). No results fabricated. |
| Local Node.js sequential baseline probe | **PASS** | Executed against `localhost:3000` + `localhost:4000` + disposable `skillforge_e2e_test` (see `PHASE_18_PERFORMANCE_BASELINE.md`). |
| Remote Render / Vercel / Neon load test | **`NOT TESTED`** | Explicitly blocked by safety guard for `moderate` and `stress` profiles to protect free-tier services. |

## 2. Upgraded k6 Suite Coverage

File: [skillforge-k6.js](file:///d:/skillforge-ai/infrastructure/load-tests/skillforge-k6.js)

### Scenarios Covered (10/10)
1. **Homepage availability** (`GET /` on Next.js web server)
2. **Health probes** (`GET /api/v1/health/live`, `GET /api/v1/health/ready`)
3. **Authentication / Login** (`POST /api/v1/auth/login`, `POST /api/v1/auth/organization/login` — accepts `200` or intentional `429`)
4. **Candidate dashboard & analytics** (`GET /api/v1/candidates/me/assessments`, `GET /api/v1/candidates/me/analytics`)
5. **Assessment start & retrieval** (`POST /api/v1/candidate/assessments/:id/start`)
6. **Question retrieval** (`GET /api/v1/candidate/attempts/:id/questions`)
7. **Answer autosave** (`PUT /api/v1/candidate/attempts/:id/answers/:qId` — accepts `200` or `409`)
8. **Assessment submission & evaluation queue** (`POST /api/v1/candidate/attempts/:id/submit`, `POST /api/v1/attempts/:id/evaluate`, gated behind `-e ENABLE_SUBMIT=true`)
9. **Organization analytics** (`GET /api/v1/organizations/:id/analytics/overview?days=30`)
10. **CSV export** (`GET /api/v1/organizations/:id/analytics/export/evaluations.csv` — accepts `200` or intentional `429`)

### Load Profiles

| Profile | Config | Intended Target | Remote Free-Tier Guard |
| :--- | :--- | :--- | :--- |
| `smoke` | `1 VU`, `30s` | Local / controlled sanity check | Allowed |
| `baseline` | `5 VUs`, `2m` | Local / disposable DB steady-state | Allowed (manual approval recommended) |
| `moderate` | Ramp `2 -> 10 -> 0` over `2m` | Local / disposable DB only | **Hard-aborts** unless `ALLOW_REMOTE_STRESS=true` |
| `stress` | Ramp `5 -> 20 -> 0` over `3m` | Local / disposable DB only | **Hard-aborts** unless `ALLOW_REMOTE_STRESS=true` |

### Configured Thresholds
- `http_req_failed`: `rate < 0.02`
- `http_req_duration`: `p(50) < 300ms`, `p(95) < 1000ms`, `p(99) < 2000ms`
- `sf_errors`: `rate < 0.02`
- `sf_timeouts`: `rate < 0.01`

### Custom Metrics Emitted
- Rates: `sf_errors`, `sf_timeouts`
- Trends: `sf_homepage_ms`, `sf_health_ms`, `sf_auth_ms`, `sf_autosave_ms`, `sf_analytics_ms`, `sf_csv_ms`, `sf_eval_queue_ms`

## 3. Rate-Limit & Test Data Assumptions
- `ThrottlerGuard` stays **100% enforced** during load tests:
  - `POST /auth/login`: `10/min` per IP (`429` expected under repeated single-IP VUs and counted as non-error in smoke checks).
  - `POST /auth/register`: `5/min` per IP.
  - `GET .../export/*.csv`: `10/min` per IP.
  - `PUT .../answers/:qId`: `180/min` per IP.
  - Global default: `120/min` per IP.
- `ENABLE_SUBMIT=true` should only be passed for disposable synthetic attempts because submission transitions the attempt out of `IN_PROGRESS` permanently.

## 4. Reference Results (Real Local Node Probe — NOT k6)

Until `k6` is installed locally or run via GitHub Actions (`grafana/k6-action` or Docker `grafana/k6`), the only measured numbers are the sequential Node.js baseline run recorded in [PHASE_18_PERFORMANCE_BASELINE.md](file:///d:/skillforge-ai/docs/PHASE_18_PERFORMANCE_BASELINE.md) (`runId: perf-my72d2ha-3b96df`, `0%` errors across 11 endpoints; `p50` `2.27–14.26 ms` excluding Argon2id login at `153 ms` and evaluation trigger at `75.01 ms`).

## 5. How to Execute When `k6` Is Available

```powershell
# Install k6 (Windows, optional)
winget install k6 --source winget

# Run smoke profile against local disposable stack
k6 run -e SCENARIO=smoke -e BASE_URL=http://localhost:4000/api/v1 -e WEB_URL=http://localhost:3000 infrastructure/load-tests/skillforge-k6.js

# Run moderate ramp locally with synthetic credentials
k6 run -e SCENARIO=moderate -e VUS=10 -e TEST_EMAIL=<synthetic> -e TEST_PASSWORD=<synthetic> -e ORG_EMAIL=<synthetic> -e ORG_PASSWORD=<synthetic> -e ORG_ID=<org-uuid> -e ASSESSMENT_ID=<assessment-uuid> infrastructure/load-tests/skillforge-k6.js
```
