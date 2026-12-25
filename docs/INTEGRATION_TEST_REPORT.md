# SkillForge AI — Live PostgreSQL Integration Test Report

## Command Executed
```powershell
npx --workspace=@skillforge/api jest --config jest.integration.config.json --runInBand
```

## Target Database
Local PostgreSQL `skillforge_ai` (isolated test rows with random UUID suffixes, cleaned up in `afterAll` in FK-safe order).

## Results (`PASS — 1 suite, 2 tests, 11.55s`)
1. **`enforces unique email and cascades refresh tokens on user delete`** — **PASS** (`182 ms`).
2. **`enforces org/member/assessment constraints and atomic evaluation job lease claiming`** — **PASS** (`218 ms`):
   - Verified duplicate `[organizationId, userId]` membership rejected by PostgreSQL.
   - Verified duplicate `evaluation_jobs.idempotency_key` rejected by PostgreSQL.
   - Verified two concurrent `Promise.all` workers racing to claim the same `QUEUED` job results in **exactly 1 winner** (`claimA.count + claimB.count === 1`).
   - Verified `RESTRICT` FK on `assessment_questions.question_id` prevents deleting questions still linked to assessments.
