# Phase 13 — Stage 6: Performance & Load Test Report

**Date:** 2026-12-26  
**Suite:** [infrastructure/load-tests/skillforge-k6.js](file:///d:/skillforge-ai/infrastructure/load-tests/skillforge-k6.js)  
**Documentation:** [infrastructure/load-tests/README.md](file:///d:/skillforge-ai/infrastructure/load-tests/README.md)

## Execution Status: **NOT TESTED**
- `k6` is **not installed** on this Windows host, and no dedicated staging environment is provisioned in this session.
- **No synthetic latency or throughput numbers are fabricated.**

## Scenarios Implemented
1. **`smoke`** (1 VU, 30s): `/health/live`, `/health/ready`.
2. **`baseline`** (5 VUs, 2m): health probes, login, candidate assessments & analytics.
3. **`load`** (ramp 5 → 25 → 0 VUs): full flow including exam start, question fetch, answer autosave (`PUT`), and optional submission (`ENABLE_SUBMIT=true`).

## Configured Pass Thresholds
- `http_req_failed`: `< 2%`
- `http_req_duration`: `p(50) < 300 ms`, `p(95) < 1000 ms`, `p(99) < 2000 ms`
- `sf_errors`: `< 2%`

## Before Running Against Staging
- Provision synthetic candidate accounts and a dedicated published assessment.
- Keep `ENABLE_SUBMIT=false` for repeatable runs (only enable against disposable attempts).
- Account for `/auth/login` strict throttling (`10/min` per IP) when testing > 10 VUs from a single IP.
