# Phase 13 — Stage 5: Private File Storage, Malware Scanning & Database Disaster Recovery

**Date:** 2026-12-26  
**Scope:** Private object storage abstraction, magic-byte validation, fail-closed ClamAV TCP scanning, short-lived SigV4 presigned URLs, and automated PostgreSQL backup/restore verification scripts.

> **Operational Status:**
> - **File Storage:** `STORAGE_PROVIDER=local` (private `./uploads` outside webroot, `0o600` permissions). S3/R2 adapter ready via env vars; **no live bucket provisioned** in this environment.
> - **Malware Scanning:** Fail-closed ClamAV `clamd` client implemented (`MALWARE_SCAN_REQUIRED=true` in production blocks uploads if unreachable). **No live ClamAV daemon provisioned** locally.
> - **PostgreSQL Backups:** Executable `pg_dump` custom-format + verification scripts added. **`pg_dump` / `pg_restore` binaries are not installed on this Windows host**, so live backup/restore execution is marked **NOT TESTED**.

## 1. Part A — Private File Storage & Upload Security
- **`apps/api/src/storage/` (global `StorageModule`, zero new npm dependencies):**
  - [file-security.ts](file:///d:/skillforge-ai/apps/api/src/storage/file-security.ts): Size cap (`10 MB`), extension + declared MIME allowlist (`.pdf`, `.doc`, `.docx`), **magic-byte signature validation** (`%PDF-`, OLE2 CFBF, ZIP/OOXML), filename/header sanitization, and randomized tenant-scoped object keys (`<ns>/<ownerId>/<uuid>-<rand>.<ext>`).
  - [clamav-scanner.service.ts](file:///d:/skillforge-ai/apps/api/src/storage/clamav-scanner.service.ts): TCP `INSTREAM` scanner using Node built-in `node:net`. Returns `CLEAN`, `INFECTED`, `ERROR`, or `SKIPPED_DEV`. **Fails closed (`503 Service Unavailable`) when `MALWARE_SCAN_REQUIRED=true` and scanner is unreachable/unconfigured.**
  - [local-storage.provider.ts](file:///d:/skillforge-ai/apps/api/src/storage/local-storage.provider.ts): Private dev folder with canonical root-prefix path-traversal blocking and `0o600` file permissions.
  - [s3-storage.provider.ts](file:///d:/skillforge-ai/apps/api/src/storage/s3-storage.provider.ts): Zero-SDK AWS SigV4 S3-compatible private bucket client (supports Cloudflare R2, AWS S3, Backblaze B2, MinIO). Never sets public ACLs; clamps presigned GET URLs to **60–900 seconds** with forced `Content-Disposition: attachment`.
  - [storage.service.ts](file:///d:/skillforge-ai/apps/api/src/storage/storage.service.ts): Orchestrates validation → malware scan → SHA-256 digest → private storage.

### Cost-Effective Private Storage Evaluation
- **Cloudflare R2:** S3-compatible, zero egress fees (verify current free-tier quotas and retention terms directly on Cloudflare docs prior to provisioning).
- **Backblaze B2 / AWS S3:** Mature private object storage with lifecycle rules and server-side encryption (verify current pricing before enabling).

## 2. Part B — PostgreSQL Backup & Disaster Recovery
- **[infrastructure/scripts/backup-postgres.sh](file:///d:/skillforge-ai/infrastructure/scripts/backup-postgres.sh)** & **[backup-postgres.ps1](file:///d:/skillforge-ai/infrastructure/scripts/backup-postgres.ps1):**
  - `pg_dump --format=custom --no-owner --no-acl` into `0700` directory with `0600` archive permissions.
  - Immediate integrity check via `pg_restore --list`.
  - Optional AES-256-CBC (PBKDF2, 200k iterations) encryption via `BACKUP_ENCRYPTION_KEY`.
  - SHA-256 sidecar checksum (`.sha256`) + configurable retention cleanup (`BACKUP_RETENTION_DAYS`, default 14).
  - Never logs `DATABASE_URL` or encryption passphrases.
- **[infrastructure/scripts/verify-restore-postgres.sh](file:///d:/skillforge-ai/infrastructure/scripts/verify-restore-postgres.sh):**
  - Verifies `.sha256`, decrypts `.enc` into temporary file with `trap` cleanup, restores into a disposable DB, lists public tables & applied `_prisma_migrations`.
  - **Safety abort:** Refuses to run unless the target database name contains `_verify`, `_restore`, or `_test`.
- **Target Beta Objectives (Documented — Verify During Drill):**
  - **RPO:** ≤ 24 hours (daily scheduled `pg_dump` to encrypted private bucket; pair with Neon PITR if enabled on your Neon plan).
  - **RTO:** ≤ 60 minutes (restore custom dump into fresh Postgres instance + run `prisma migrate deploy` + verify `/api/v1/health`).

## 3. Operational Monitoring & Alerting Checks (Required Before Launch)
- Alert on missing daily `.dump.sha256` artifact (> 26 hours old).
- Alert on non-zero exit code from scheduled backup or weekly `verify-restore-postgres.sh` job.
- Monitor `StorageService.getStatus()` (`malwareScannerConfigured`, `storageConfigured`) and alert on HTTP `503` upload rejections indicating ClamAV outage.
- Monitor private bucket usage & lifecycle rules to avoid storage exhaustion.

## 4. Verification Summary
- Unit tests: [storage.service.spec.ts](file:///d:/skillforge-ai/apps/api/src/storage/storage.service.spec.ts) (8 tests) — env validation, magic-byte & spoofed MIME rejection, extension mismatch, oversized files, filename/header sanitization, path-traversal blocking, private local storage + SHA-256, EICAR rejection, fail-closed `503` on scanner outage, and SigV4 presigned GET URL clamping.
- Live S3/R2 upload test: **NOT TESTED** (no S3/R2 credentials provisioned).
- Live ClamAV `clamd` TCP scan test: **NOT TESTED** (no ClamAV daemon provisioned).
- Live `pg_dump` / `verify-restore-postgres.sh` execution: **NOT TESTED** (`pg_dump`/`pg_restore` not installed on this Windows host).

## 5. Recommended Next Stage: **Stage 6 — Monitoring, Structured Logging, Alerting, Load Testing & Controlled Beta Launch Checklist**
