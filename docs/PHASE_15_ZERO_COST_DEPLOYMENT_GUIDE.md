# SkillForge AI — Phase 15: Zero-Cost Deployment Guide

**Date:** 2026-12-28  
**Budget Policy:** **\$0/month** — zero paid subscriptions, zero paid malware-scanning SaaS, zero public object buckets.  
**Live Frontend:** `https://skillforge-ai-omega-eight.vercel.app/`  
**Live Backend:** `https://skillforge-ai-4zq3.onrender.com/api/v1`

> **Production Readiness Notice:** **Do NOT claim production file-upload readiness** until a private Cloudflare R2 bucket AND a reachable, private ClamAV scanner are provisioned and verified end-to-end in staging. Until then, production uploads **intentionally fail closed (`503 Service Unavailable`)** and must remain disabled (`STORAGE_ALLOW_PRODUCTION_UPLOADS=false`).

---

## 1. Cloudflare R2 Standard Free Tier (Verified Official Allowance)

Per [Cloudflare R2 pricing documentation](https://developers.cloudflare.com/r2/pricing/):

| Resource | Monthly Free Allowance | SkillForge AI Default Safeguard | Config Variable |
| :--- | :--- | :--- | :--- |
| Standard Storage | **10 GB-month** | **8 GiB hard cap** (warn at 75%) | `STORAGE_MAX_TOTAL_BYTES=8589934592`, `STORAGE_WARN_THRESHOLD_PERCENT=75` |
| Class A Ops (PUT / LIST / DELETE) | **1,000,000 / mo** | **800,000 / mo hard cap** | `STORAGE_MAX_MONTHLY_CLASS_A_OPS=800000` |
| Class B Ops (GET / HEAD) | **10,000,000 / mo** | **8,000,000 / mo hard cap** | `STORAGE_MAX_MONTHLY_CLASS_B_OPS=8000000` |
| Internet Egress | **\$0.00 (Always Free)** | Short-lived SigV4 GET URLs (`60–900s`) | `S3_SIGNED_URL_TTL_SECONDS=300` |

### Private Bucket Setup Checklist (Manual — Do Not Modify Live Settings Automatically)
1. Create a **Standard** R2 bucket named e.g. `skillforge-private-staging` (do **not** select Infrequent Access).
2. **Keep public access DISABLED:**
   - Do **not** enable the `r2.dev` public subdomain.
   - Do **not** attach a public custom domain.
3. Add a bucket **lifecycle rule** to abort incomplete multipart uploads after 1 day (avoids hidden storage growth).
4. Create an **R2 API Token** scoped strictly to **Object Read & Write** on that single bucket only (no Account Admin permissions).
5. Configure Render backend environment variables (never in Vercel `NEXT_PUBLIC_*`):
   ```env
   STORAGE_PROVIDER=s3
   S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
   S3_REGION=auto
   S3_BUCKET=skillforge-private-staging
   S3_ACCESS_KEY_ID=<SECRET_R2_KEY_ID>
   S3_SECRET_ACCESS_KEY=<SECRET_R2_SECRET>
   S3_SIGNED_URL_TTL_SECONDS=300
   STORAGE_MAX_TOTAL_BYTES=8589934592
   STORAGE_WARN_THRESHOLD_PERCENT=75
   STORAGE_MAX_MONTHLY_CLASS_A_OPS=800000
   STORAGE_MAX_MONTHLY_CLASS_B_OPS=8000000
   ```
6. **Billing safety:** Set a usage/email alert in the Cloudflare dashboard at **80% of free storage/ops** alongside the API-level caps above. Note that `StorageService` Class A/B counters are in-memory per API instance (reset on restart/deploy); always treat Cloudflare dashboard metrics as the billing source of truth.

---

## 2. Local ClamAV via Docker (Zero-Cost Dev & Testing)

Run ClamAV strictly on localhost using [clamav-compose.yml](file:///d:/skillforge-ai/infrastructure/docker/clamav-compose.yml):

```powershell
# Start private local ClamAV daemon (binds ONLY to 127.0.0.1:3310)
docker compose -f infrastructure/docker/clamav-compose.yml up -d

# Wait until healthy (first startup downloads virus signatures — allow ~2 min)
docker compose -f infrastructure/docker/clamav-compose.yml ps

# Stop when finished
docker compose -f infrastructure/docker/clamav-compose.yml down
```

Local `apps/api/.env` settings for scanning tests:
```env
CLAMAV_HOST=127.0.0.1
CLAMAV_PORT=3310
CLAMAV_TIMEOUT_MS=10000
MALWARE_SCAN_REQUIRED=true
```

### Security Rules Enforced
- **Never expose TCP port `3310` publicly** (`clamav-compose.yml` binds `"127.0.0.1:3310:3310"` only).
- **Zero code changes for future remote deployment:** Point `CLAMAV_HOST` and `CLAMAV_PORT` to a private VPC/sidecar `clamd` service whenever a zero-cost private host is added.
- **No silent skips in production:**
  - `ClamAvScannerService.isRequired()` unconditionally returns `true` whenever `NODE_ENV=production` (even if `MALWARE_SCAN_REQUIRED=false`).
  - `apiEnvSchema` rejects `MALWARE_SCAN_REQUIRED=false` in production and rejects `STORAGE_ALLOW_PRODUCTION_UPLOADS=true` without `CLAMAV_HOST`.
  - If Render cannot reach a private scanner, keep `STORAGE_ALLOW_PRODUCTION_UPLOADS=false` (and leave `CLAMAV_HOST` blank) so all production upload endpoints **fail closed with HTTP `503 Service Unavailable`**.

---

## 3. Local PostgreSQL Disposable Backup & Restore Testing (\$0)

No paid backup service is required for beta testing. Use your local PostgreSQL instance (or local Docker `postgres:16-alpine` container) with a disposable DB named `skillforge_restore_verify`:

```powershell
# 1. Create disposable local target database (example using psql on a dev host)
createdb skillforge_restore_verify

# 2. Run custom-format backup with optional AES-256-CBC encryption
$env:DATABASE_URL = "postgresql://<local-user>:<local-pass>@localhost:5432/skillforge_ai"
$env:BACKUP_ENCRYPTION_KEY = "<strong-random-local-passphrase>"
$env:BACKUP_LOG_FILE = ".\backups\postgres\backup.log"
.\infrastructure\scripts\backup-postgres.ps1

# 3. Verify restore into disposable DB (WSL / Linux / Git Bash with pg_restore & psql)
VERIFY_DATABASE_URL="postgresql://<local-user>:<local-pass>@localhost:5432/skillforge_restore_verify" \
  BACKUP_ENCRYPTION_KEY="<strong-random-local-passphrase>" \
  bash infrastructure/scripts/verify-restore-postgres.sh ./backups/postgres/skillforge_<ts>.dump.enc
```

> **Safety rule:** `verify-restore-postgres.sh` refuses to execute unless the target database name contains `_verify`, `_restore`, or `_test`. Never point it at staging or production.

---

## 4. Verification Status Matrix (Honest Separation)

| Control | Status | Evidence |
| :--- | :---: | :--- |
| R2 Standard quota / Class A & B / production kill-switch safeguards | **LOCALLY TESTED** | Unit tests in `storage.service.spec.ts` + Zod rules in `packages/validation/src/index.ts` |
| Private S3/R2 SigV4 signing, HTTPS enforcement in prod, 60–900s URL clamping, `attachment` disposition | **LOCALLY TESTED** | Unit tests in `storage.service.spec.ts` |
| Production fail-closed malware lock (never silently skipped) | **LOCALLY TESTED** | `clamav-scanner.spec.ts` + `storage.service.spec.ts` + `apiEnvSchema` |
| ClamAV TCP `INSTREAM` protocol (`OK`, EICAR `FOUND`, malformed, unreachable) | **LOCALLY TESTED** | Ephemeral mock TCP `clamd` server in `clamav-scanner.spec.ts` |
| Candidate binary upload, SHA-256 dedup, cross-tenant IDOR check, object delete, audit logs | **LOCALLY TESTED** | `candidate.service.spec.ts` |
| Live Cloudflare R2 private bucket upload / signed GET / lifecycle rules | **UNVERIFIED IN STAGING** | No R2 credentials provisioned yet |
| Live ClamAV Docker container (`clamav/clamav:stable`) EICAR scan | **UNVERIFIED IN STAGING** | `docker` CLI not installed on this Windows host |
| Live Render → private ClamAV connectivity | **BLOCKED / UNVERIFIED** | Render free tier has no private ClamAV sidecar; keep `STORAGE_ALLOW_PRODUCTION_UPLOADS=false` |
| Live `pg_dump` / `pg_restore` disposable restore drill | **UNVERIFIED LOCALLY** | `psql`, `pg_dump`, `pg_restore` not installed on this Windows host |
| Migration `20261228120000_add_stored_files` on staging Neon | **NOT APPLIED** | Pending controlled `prisma migrate deploy` using `DIRECT_URL` |
