#!/usr/bin/env bash
# ==============================================================================
# SkillForge AI — Disposable PostgreSQL Restore Verification Script
# SAFETY: Refuses to run unless VERIFY_DATABASE_URL targets a disposable DB
# whose name contains "_verify", "_restore", or "_test".
# Never point this script at production!
# ==============================================================================
set -euo pipefail

BACKUP_FILE="${1:?Usage: verify-restore-postgres.sh <path-to-dump-or-enc>}"
: "${VERIFY_DATABASE_URL:?VERIFY_DATABASE_URL pointing to a disposable database is required}"

DB_NAME="$(echo "${VERIFY_DATABASE_URL}" | sed -E 's|^.*/([^/?]+).*$|\1|')"
if [[ ! "${DB_NAME}" =~ (_verify|_restore|_test) ]]; then
  echo "SAFETY ABORT: Target database '${DB_NAME}' must contain _verify, _restore, or _test." >&2
  exit 1
fi

if [[ -f "${BACKUP_FILE}.sha256" ]]; then
  echo "[$(date -u +%FT%TZ)] Verifying SHA-256 checksum..."
  sha256sum -c "${BACKUP_FILE}.sha256"
fi

RESTORE_INPUT="${BACKUP_FILE}"
TMP_DEC=""
trap '[[ -n "${TMP_DEC}" ]] && rm -f "${TMP_DEC}"' EXIT

if [[ "${BACKUP_FILE}" == *.enc ]]; then
  : "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY is required to decrypt .enc backup}"
  TMP_DEC="$(mktemp /tmp/sf_restore_XXXXXX.dump)"
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
    -pass env:BACKUP_ENCRYPTION_KEY \
    -in "${BACKUP_FILE}" \
    -out "${TMP_DEC}"
  RESTORE_INPUT="${TMP_DEC}"
fi

echo "[$(date -u +%FT%TZ)] Restoring into disposable database '${DB_NAME}'..."
pg_restore --clean --if-exists --no-owner --no-acl --dbname="${VERIFY_DATABASE_URL}" "${RESTORE_INPUT}"

echo "[$(date -u +%FT%TZ)] Checking core tables, row counts, and Prisma migrations..."
psql "${VERIFY_DATABASE_URL}" -v ON_ERROR_STOP=1 -c "
  SELECT table_name
  FROM information_schema.tables
  WHERE table_schema = 'public'
  ORDER BY table_name;
  SELECT count(*) AS applied_migrations FROM _prisma_migrations WHERE finished_at IS NOT NULL;
  SELECT 'users' AS table_name, count(*) AS rows FROM users
  UNION ALL SELECT 'organizations', count(*) FROM organizations
  UNION ALL SELECT 'assessments', count(*) FROM assessments
  UNION ALL SELECT 'assessment_attempts', count(*) FROM assessment_attempts
  UNION ALL SELECT 'evaluations', count(*) FROM evaluations;
"

echo "[$(date -u +%FT%TZ)] Restore verification succeeded for '${DB_NAME}'."
