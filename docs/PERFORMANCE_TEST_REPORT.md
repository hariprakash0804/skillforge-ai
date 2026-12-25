# SkillForge AI — Performance Test Report

## Load Test Script
- Created [tests/load/k6-smoke.js](file:///d:/skillforge-ai/tests/load/k6-smoke.js) (ramps 0 → 10 → 25 → 0 VUs over 60s targeting `GET /api/v1/health`, thresholds `p(95)<500ms`, error rate `<1%`).

## Execution Status
- **Status:** `NOT RUN` (the `k6` CLI is not installed on this Windows host).
- Run against a staging deployment once `k6` is installed:
  ```powershell
  k6 run -e API_URL=https://staging-api.yourdomain.com/api/v1 tests/load/k6-smoke.js
  ```
- **No performance numbers have been invented.**
