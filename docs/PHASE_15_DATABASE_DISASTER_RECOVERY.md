# SkillForge AI — Phase 15.3: PostgreSQL Backup & Disaster Recovery

**Date:** 2026-12-28  
**Scope:** Automated custom-format `pg_dump` backups, optional AES-256-CBC (PBKDF2) encryption, integrity verification, execution logging, retention cleanup, and disposable restore verification.

> **Verification Status:**
> - **Scripts & Documentation:** `IMPLEMENTED` ([backup-postgres.sh](file:///d:/skillforge-ai/infrastructure/scripts/backup-postgres.sh), [backup-postgres.ps1](file:///d:/skillforge-ai/infrastructure/scripts/backup-postgres.ps1), [verify-restore-postgres.sh](file:///d:/skillforge-ai/infrastructure/scripts/verify-restore-postgres.sh)).
> - **Live Backup & Restore Execution:** `NOT TESTED` locally (`psql`, `pg_dump`, and `pg_restore` binaries are not installed on this Windows host). Must be executed on a Linux runner / CI job / staging host with PostgreSQL client tools installed before declaring production DR verified.

---

## 1. Recovery Objectives & Retention Policy

| Metric | Beta Target | Notes |
| :--- | :--- | :--- |
| **RPO (Recovery Point Objective)** | **≤ 24 hours** | Daily scheduled `pg_dump` custom-format backup to encrypted private bucket; pair with Neon point-in-time restore (PITR) if available on your Neon plan |
| **RTO (Recovery Time Objective)** | **≤ 60 minutes** | Provision fresh PostgreSQL DB → decrypt & restore latest verified `.dump.enc` → run `prisma migrate deploy` → verify `/api/v1/health/ready` |
| **Retention Policy** | **14 days default** | Configurable via `BACKUP_RETENTION_DAYS`; recommended production schedule: 14 daily + 4 weekly + 3 monthly encrypted off-site archives |
| **Encryption** | **AES-256-CBC (PBKDF2, 200k iterations)** | Enabled automatically when `BACKUP_ENCRYPTION_KEY` is set; plaintext dump deleted after encryption; fail-closed if `openssl` is missing while key is set |
| **Integrity Check** | **`pg_restore --list` + SHA-256 sidecar** | Verified immediately after dump creation and re-verified before restore |

---

## 2. Backup Scripts & Enhancements Applied in Phase 15.3

- **[backup-postgres.sh](file:///d:/skillforge-ai/infrastructure/scripts/backup-postgres.sh):**
  - Uses `pg_dump --format=custom --no-owner --no-acl` into `0700` dir with `0600` file permissions.
  - Verifies archive TOC with `pg_restore --list`.
  - Encrypts with OpenSSL AES-256-CBC (PBKDF2, 200,000 iterations) when `BACKUP_ENCRYPTION_KEY` is set.
  - Generates `.sha256` sidecar checksum.
  - Optional execution log file via `BACKUP_LOG_FILE` (never logs `DATABASE_URL` or passphrases).
  - Deletes archives older than `BACKUP_RETENTION_DAYS`.
- **[backup-postgres.ps1](file:///d:/skillforge-ai/infrastructure/scripts/backup-postgres.ps1):**
  - Enhanced in Phase 15.3 with optional OpenSSL AES-256-CBC encryption (fails safely & removes plaintext archive if `openssl` is missing or encryption fails), structured UTC execution log file support (`BACKUP_LOG_FILE`), `pg_restore --list` integrity verification, SHA-256 sidecar, and retention cleanup.
- **[verify-restore-postgres.sh](file:///d:/skillforge-ai/infrastructure/scripts/verify-restore-postgres.sh):**
  - **Safety guard:** Refuses to run unless the target database name in `VERIFY_DATABASE_URL` contains `_verify`, `_restore`, or `_test` (never touches production!).
  - Verifies `.sha256`, decrypts `.enc` into a temp file cleaned up via `trap`, runs `pg_restore --clean --if-exists`, and prints public table list, `_prisma_migrations` count, and row counts for core tables (`users`, `organizations`, `assessments`, `assessment_attempts`, `evaluations`).

---

## 3. Recommended Backup Schedule & Failure Handling

1. **Daily Automated Job (GitHub Actions scheduled workflow, Render Cron Job, or Linux cron):**
   - Run `backup-postgres.sh` with Neon's **direct (non-pooled)** `DATABASE_URL`, strong `BACKUP_ENCRYPTION_KEY`, and `BACKUP_LOG_FILE`.
   - Upload `skillforge_<timestamp>.dump.enc` and `.sha256` to a **private** S3/R2 bucket with versioning and object lifecycle retention (never a public bucket).
2. **Weekly Automated Restore Drill:**
   - Spin up a disposable PostgreSQL container or ephemeral Neon branch ending in `_verify`.
   - Run `verify-restore-postgres.sh <latest-dump.enc>` and alert on non-zero exit code.
3. **Failure Handling & Alerts:**
   - Alert if a backup job exits non-zero.
   - Alert if no new verified `.sha256` artifact appears within **26 hours**.
   - Alert if a weekly restore verification fails or `_prisma_migrations` count mismatches repo migrations.
   - Never delete the last known good backup during a failed run (`set -euo pipefail` stops before retention cleanup on error).

---

## 4. Full Recovery Runbook (Disposable / Production Replacement DB)

1. Declare incident and place API in maintenance / pause traffic to stop new writes.
2. Provision a clean target PostgreSQL instance (or Neon recovery branch).
3. Download the latest verified `.dump.enc` and `.sha256` from private backup storage.
4. Verify integrity: `sha256sum -c skillforge_<ts>.dump.enc.sha256`.
5. Decrypt to a restricted temp file (`0600`) using `BACKUP_ENCRYPTION_KEY` from your secret manager.
6. Restore using `pg_restore --clean --if-exists --no-owner --no-acl --dbname="$TARGET_DIRECT_URL" <file.dump>`.
7. Run `npx --workspace=@skillforge/api prisma migrate deploy` with `DIRECT_URL` set to ensure schema parity.
8. Verify row counts on `users`, `organizations`, `assessments`, `assessment_attempts`, `evaluations`, and `stored_files`.
9. Point API `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) to the recovered database, restart API, and verify `GET /api/v1/health/ready` returns HTTP `200`.
10. Securely delete temporary decrypted dump files.
