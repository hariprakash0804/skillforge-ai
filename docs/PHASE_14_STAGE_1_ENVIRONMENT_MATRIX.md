# SkillForge AI — Phase 14, Stage 1: Environment Variable Matrix

**Date:** 2026-12-26  
**Scope:** Cross-check of every environment variable across:
- `packages/validation/src/index.ts` (`apiEnvSchema`)
- Root `.env.example` (note: `apps/api/.env.example` and `apps/web/.env.example` do **not** exist)
- Recursive source scans of `apps/api/src` and `apps/web/src`
- `docker-compose.prod.yml`
- Target Render API and Vercel Web environments

> **Security note:** Zero actual secret values are recorded in this document. `git ls-files` verified **0 tracked `.env`/`.pem`/`.key`/`uploads/` files**.

---

## 1. Frontend Variables (`@skillforge/web` / Vercel)

Recursive scan across all files in `apps/web/src` for `NEXT_PUBLIC_*` and `process.env.*` returned **exactly 1 variable**:

| Variable | Referenced At | Exposed to Browser? | Vercel Staging Requirement | Status |
| :--- | :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `apps/web/src/lib/api-client.ts:2`, `apps/web/src/services/analytics.ts:4`, `apps/web/src/services/health.ts:4` | Yes (build-time baked) | **Required** — exact HTTPS staging API base URL ending in `/api/v1` (e.g., `https://<api-host>/api/v1`) | **PASS** (sole public var; no secrets leaked) |

- **Secret leak check:** **PASS** — `0` backend secrets (`JWT_*`, `DATABASE_URL`, `SMTP_*`, `S3_*`, `JUDGE0_*`, `GEMINI_API_KEY`) appear in `NEXT_PUBLIC_*` or `apps/web/src`.
- **Template gap:** `apps/web/.env.example` is missing (**FAIL**).

---

## 2. Backend Core, Auth & Database Variables (`@skillforge/api` / Render)

| Variable | In `apiEnvSchema`? | In `.env.example`? | In `apps/api/src`? | In `docker-compose.prod.yml`? | Render Staging Requirement | Notes / Audit Status |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `NODE_ENV` | Yes (`development` default) | Yes | Yes | Yes (`production`) | **Required:** `production` | **PASS** |
| `API_PORT` | Yes (`4000` default) | Yes | Yes (`main.ts:32`) | Yes (`4000`) | **Required** unless `PORT` fallback added | **FAIL** — `main.ts` does not fall back to Render's injected `PORT` |
| `PORT` | No | No | No | No | Auto-injected by Render | **FAIL** — ignored by `main.ts` |
| `API_PREFIX` | Yes (`api/v1` default) | Yes | Yes | Yes (`api/v1`) | Optional (default `api/v1`) | **PASS** |
| `CORS_ORIGIN` | Yes (prod forbids `*`/empty) | Yes | Yes | Yes | **Required:** exact HTTPS Vercel origin(s), comma-separated, no trailing slash | **PASS** (validated in prod) |
| `TRUST_PROXY` | **No** | Yes (`false`) | Yes (`main.ts:47,108`) | **No** | **Required on Render:** `true` | **FAIL** — not validated in `apiEnvSchema`; critical for accurate IP rate limiting behind Render proxy |
| `DATABASE_URL` | Yes (required in prod) | Yes | Yes (Prisma) | Yes | **Required:** Neon TLS URL (`?sslmode=require`) | **PASS** |
| `DIRECT_URL` | **No** | **No** | **No** | **No** | **Recommended for Neon:** non-pooled URL for `prisma migrate deploy` | **FAIL** — missing `directUrl` in `apps/api/prisma/schema.prisma` |
| `REDIS_URL` | **No** | Yes | **No** (unused today) | **No** | Not used yet (evaluation uses PostgreSQL leases) | **INFO** — obsolete/future variable; document as optional |
| `JWT_ACCESS_SECRET` | Yes (`min(32)`, required & distinct in prod) | Yes | Yes (`auth.service.ts`) | Yes | **Required:** strong random ≥ 32 chars (distinct) | **PASS** |
| `JWT_REFRESH_SECRET` | Yes (`min(32)`, required & distinct in prod) | Yes | Yes (`auth.service.ts`) | Yes | **Required:** strong random ≥ 32 chars (distinct) | **PASS** |
| `JWT_ACCESS_EXPIRES_IN` | Yes (`15m` default) | Yes | Yes | Yes | Optional (`15m`) | **PASS** |
| `JWT_REFRESH_EXPIRES_IN` | Yes (`7d` default) | Yes | Yes | Yes | Optional (`7d`) | **PASS** |
| `COOKIE_DOMAIN` | Yes (optional) | **No** | Yes (`auth.controller.ts:268`) | **No** | Optional (set only for shared custom parent domain e.g. `.skillforge.example`) | **PASS** (missing from `.env.example`) |
| `COOKIE_SECURE` | Yes (optional; forced `true` in prod) | **No** | Yes (`auth.controller.ts:266`) | Yes (`true`) | Optional (forced `true` in `NODE_ENV=production`) | **PASS** |
| `COOKIE_SAME_SITE` | **No** | **No** | **No** (hardcoded `'lax'`) | **No** | Needed only if API & Web stay on separate eTLD+1 domains (`onrender.com` + `vercel.app`) | **FAIL** — cross-site refresh cookie risk |
| `APP_PUBLIC_URL` | Yes (`http://localhost:3000` default) | Yes | Yes (email links) | **No** | **Required:** exact HTTPS Vercel web URL | **FAIL** — missing in `docker-compose.prod.yml`; defaults to `localhost` if omitted on Render |

---

## 3. Transactional Email Variables (Phase 13 Stage 4)

| Variable | In `apiEnvSchema`? | In `.env.example`? | In `apps/api/src`? | In `docker-compose.prod.yml`? | Render Staging Requirement | Notes / Audit Status |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `EMAIL_PROVIDER` | Yes (`mock` default) | Yes | Yes | **No** | `mock` until SMTP configured, then `smtp` | **PASS** |
| `SMTP_HOST` | Yes (required when `smtp`) | Yes | Yes | **No** | Required when `EMAIL_PROVIDER=smtp` | **PASS** |
| `SMTP_PORT` | Yes (optional, `1–65535`) | Yes (`587`) | Yes | **No** | Required when `smtp` (typically `587` or `465`) | **PASS** |
| `SMTP_SECURE` | Yes (`true`/`false`) | Yes (`false`) | Yes | **No** | `false` for STARTTLS `587`, `true` for TLS `465` | **PASS** |
| `SMTP_USER` | Yes (optional) | Yes | Yes | **No** | Secret (Render env only) | **PASS** |
| `SMTP_PASS` | Yes (optional) | Yes | Yes | **No** | Secret (Render env only) | **PASS** |
| `EMAIL_FROM_ADDRESS` | Yes (required when `smtp`) | Yes | Yes | **No** | Verified sender address | **PASS** |
| `EMAIL_FROM_NAME` | Yes (`max(100)`) | Yes (`SkillForge AI`) | Yes | **No** | Optional sender display name | **PASS** |

---

## 4. Private File Storage & Malware Scanning Variables (Phase 13 Stage 5)

| Variable | In `apiEnvSchema`? | In `.env.example`? | In `apps/api/src`? | In `docker-compose.prod.yml`? | Render Staging Requirement | Notes / Audit Status |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `STORAGE_PROVIDER` | Yes (`local` default) | Yes | Yes | **No** | `local` (ephemeral on Render!) or `s3` (R2/S3/B2) | **INFO** — Render local disk is ephemeral across deploys; use `s3` for persistent resumes |
| `LOCAL_STORAGE_DIR` | Yes (optional) | Yes (`./uploads`) | Yes | **No** | Local dev only | **PASS** |
| `MAX_UPLOAD_BYTES` | Yes (`1024–52428800`) | Yes (`10485760`) | Yes | **No** | Optional (default 10 MB) | **PASS** |
| `S3_ENDPOINT` | Yes (URL, optional) | Yes | Yes | **No** | Required for Cloudflare R2 / MinIO / B2 | **PASS** |
| `S3_REGION` | Yes (optional) | Yes (`auto`) | Yes | **No** | `auto` for R2; AWS region for S3 | **PASS** |
| `S3_BUCKET` | Yes (required when `s3`) | Yes | Yes | **No** | Private bucket name | **PASS** |
| `S3_ACCESS_KEY_ID` | Yes (required when `s3`) | Yes | Yes | **No** | Secret (Render env only) | **PASS** |
| `S3_SECRET_ACCESS_KEY` | Yes (required when `s3`) | Yes | Yes | **No** | Secret (Render env only) | **PASS** |
| `S3_SIGNED_URL_TTL_SECONDS` | Yes (`60–900`) | Yes (`300`) | Yes | **No** | Optional (`300` recommended) | **PASS** |
| `CLAMAV_HOST` | Yes (req in prod if scan req) | Yes | Yes | **No** | Required when `MALWARE_SCAN_REQUIRED=true` | **PASS** |
| `CLAMAV_PORT` | Yes (`1–65535`) | Yes (`3310`) | Yes | **No** | Default `3310` | **PASS** |
| `CLAMAV_TIMEOUT_MS` | Yes (`1000–60000`) | Yes (`10000`) | Yes | **No** | Default `10000` | **PASS** |
| `MALWARE_SCAN_REQUIRED` | Yes (`true`/`false`) | Yes (`false`) | Yes | **No** | Fail-closed when `true` | **PASS** |

---

## 5. Coding Execution Sandbox (Judge0 CE) Variables (Phase 13 Stage 3)

| Variable | In `apiEnvSchema`? | In `.env.example`? | In `apps/api/src`? | In `docker-compose.prod.yml`? | Render Staging Requirement | Notes / Audit Status |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `JUDGE0_API_URL` | **No** | Yes | Yes | Yes | Leave blank until Judge0 CE deployed (returns `BLOCKED` safely) | **FAIL** — unvalidated in `apiEnvSchema` |
| `JUDGE0_AUTH_TOKEN` | **No** | Yes | Yes | **No** | Secret if self-hosted Judge0 uses `AUTHN_TOKEN` | **FAIL** — unvalidated & missing in prod compose |
| `JUDGE0_API_KEY` | **No** | Yes | Yes | Yes | Secret if RapidAPI Judge0 used | **FAIL** — unvalidated |
| `JUDGE0_TIMEOUT_MS` | **No** | Yes (`10000`) | Yes | **No** | Optional numeric timeout | **FAIL** — unvalidated |
| `JUDGE0_POLL_TIMEOUT_MS` | **No** | Yes (`15000`) | Yes | **No** | Optional numeric poll timeout | **FAIL** — unvalidated |
| `JUDGE0_MAX_RETRIES` | **No** | Yes (`2`) | Yes | **No** | Optional bounded retry count | **FAIL** — unvalidated |

---

## 6. AI Provider & Observability Variables

| Variable | In `apiEnvSchema`? | In `.env.example`? | In `apps/api/src`? | In `docker-compose.prod.yml`? | Render Staging Requirement | Notes / Audit Status |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `ALERT_WEBHOOK_URL` | Yes (URL, optional) | Yes | Yes | **No** | Optional (log-only alerts if blank) | **PASS** |
| `AI_PROVIDER` | **No** | Yes (`mock`) | Yes | Yes (`mock`) | `mock` default; `gemini` or `ollama` optional | **FAIL** — unvalidated enum |
| `AI_SERVICE_URL` | **No** | Yes | **No** | **No** | Optional/unused FastAPI URL | **INFO** — obsolete unless Python AI service deployed |
| `AI_TIMEOUT_MS` | **No** | **No** | Yes | **No** | Optional numeric timeout | **FAIL** — undocumented & unvalidated |
| `AI_ORG_DAILY_LIMIT` | **No** | **No** | Yes | **No** | Optional org daily quota | **FAIL** — undocumented & unvalidated |
| `GEMINI_API_KEY` | **No** | Yes | Yes | Yes | Secret when `AI_PROVIDER=gemini` | **FAIL** — unvalidated |
| `GEMINI_MODEL` | **No** | **No** | Yes | **No** | Optional model override | **FAIL** — undocumented & unvalidated |
| `OLLAMA_BASE_URL` | **No** | Yes | Yes | Yes | Optional when `AI_PROVIDER=ollama` | **FAIL** — unvalidated |
| `OLLAMA_MODEL` | **No** | **No** | Yes | **No** | Optional model override | **FAIL** — undocumented & unvalidated |

---

## 7. Summary of Schema & Template Gaps

1. **Missing template files:** `apps/api/.env.example`, `apps/web/.env.example` (only root `.env.example` exists).
2. **15 env vars referenced in API code but missing from `apiEnvSchema`:** `TRUST_PROXY`, `JUDGE0_API_URL`, `JUDGE0_AUTH_TOKEN`, `JUDGE0_API_KEY`, `JUDGE0_TIMEOUT_MS`, `JUDGE0_POLL_TIMEOUT_MS`, `JUDGE0_MAX_RETRIES`, `AI_PROVIDER`, `AI_TIMEOUT_MS`, `AI_ORG_DAILY_LIMIT`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL` (+ `PORT` fallback gap).
3. **4 undocumented env vars in `.env.example`:** `AI_TIMEOUT_MS`, `AI_ORG_DAILY_LIMIT`, `GEMINI_MODEL`, `OLLAMA_MODEL`, plus `COOKIE_DOMAIN`, `COOKIE_SECURE`, `DIRECT_URL`.
4. **Cross-service risk:** `APP_PUBLIC_URL` defaults to `http://localhost:3000` if omitted in Render/Docker — must be explicitly set to the staging HTTPS web origin so email invitation links never point to `localhost`.
5. **Production compose gap:** `docker-compose.prod.yml` does not pass Phase 13 Stage 3–6 env vars (`EMAIL_*`, `SMTP_*`, `STORAGE_*`, `S3_*`, `CLAMAV_*`, `MALWARE_SCAN_REQUIRED`, `JUDGE0_AUTH_TOKEN`, `JUDGE0_TIMEOUT_MS`, `JUDGE0_POLL_TIMEOUT_MS`, `JUDGE0_MAX_RETRIES`, `TRUST_PROXY`, `ALERT_WEBHOOK_URL`, `APP_PUBLIC_URL`).
