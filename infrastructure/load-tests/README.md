# SkillForge AI — k6 Performance Testing Suite

> **Safety Rule:** Run ONLY against a dedicated staging/local instance using synthetic test accounts. Never target production without explicit authorization.

## Scenarios

| Scenario | Command | Default Load | Purpose |
| :--- | :--- | :--- | :--- |
| Smoke | `k6 run -e SCENARIO=smoke -e BASE_URL=http://localhost:4000/api/v1 infrastructure/load-tests/skillforge-k6.js` | 1 VU, 30s | Verify probes & endpoints work cleanly |
| Baseline | `k6 run -e SCENARIO=baseline -e VUS=5 -e DURATION=2m -e BASE_URL=https://staging.example.com/api/v1 -e TEST_EMAIL=... -e TEST_PASSWORD=... infrastructure/load-tests/skillforge-k6.js` | 5 VUs, 2m | Establish steady-state p50/p95/p99 |
| Load | `k6 run -e SCENARIO=load -e VUS=25 -e BASE_URL=https://staging.example.com/api/v1 -e TEST_EMAIL=... -e TEST_PASSWORD=... -e ASSESSMENT_ID=... infrastructure/load-tests/skillforge-k6.js` | Ramp 5 → 25 → 0 VUs | Test autosave, DB pool, and rate limiting under burst |

Add `-e ENABLE_SUBMIT=true` only when using disposable synthetic attempts that allow submission.

## Thresholds & Interpretation
- `http_req_failed < 2%`
- `p(50) < 300ms`, `p(95) < 1000ms`, `p(99) < 2000ms`
- Note: `/auth/login` is intentionally throttled at `10/min` per IP; run authenticated load tests with pre-warmed tokens or separate test IPs when evaluating high VU counts.
