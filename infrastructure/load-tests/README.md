# SkillForge AI — k6 Performance & Load Testing Suite

> **Safety Rule:** Run ONLY against local or dedicated disposable test infrastructure with synthetic accounts. Never run `moderate` or `stress` profiles against free-tier Render or Neon staging without explicit approval (enforced by script safety guard).

## Load Profiles

| Profile | Command | Load | Intended Target |
| :--- | :--- | :--- | :--- |
| Smoke | `k6 run -e SCENARIO=smoke infrastructure/load-tests/skillforge-k6.js` | 1 VU, 30s | Local / staging sanity check |
| Baseline | `k6 run -e SCENARIO=baseline -e VUS=5 -e DURATION=2m ...` | 5 VUs, 2m | Local / disposable DB steady-state |
| Moderate | `k6 run -e SCENARIO=moderate -e VUS=10 ...` | Ramp 2 → 10 → 0 (2m) | Local / disposable DB ONLY |
| Stress | `k6 run -e SCENARIO=stress -e VUS=20 ...` | Ramp 5 → 20 → 0 (3m) | Local / disposable DB ONLY |

## Thresholds & Assumptions
- `http_req_failed < 2%` (`sf_errors < 2%`, `sf_timeouts < 1%`)
- `p(50) < 300ms`, `p(95) < 1000ms`, `p(99) < 2000ms`
- Note: Argon2id login is intentionally CPU-bound (~50–150ms) and throttled at `10/min` per IP; CSV exports are throttled at `10/min` per IP.
- Add `-e ENABLE_SUBMIT=true` only for disposable synthetic attempts.
