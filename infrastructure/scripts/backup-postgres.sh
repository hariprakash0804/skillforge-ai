#!/usr/bin/env bash
# ==============================================================================
# SkillForge AI — Automated PostgreSQL Backup Script (POSIX)
# Uses pg_dump custom format (-Fc), SHA-256 sidecar checksum, optional OpenSSL
# AES-256-CBC (PBKDF2) encryption, integrity check via pg_restore --list, and
# configurable retention cleanup. Never logs DATABASE_URL or encryption keys.
# ==============================================================================
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL environment variable is required}"
BACKUP_DIR="${BACKUP_DIR:-./backups/postgres}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
BACKUP_LOG_FILE="${BACKUP_LOG_FILE:-}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
ARCHIVE_PATH="${BACKUP_DIR}/skillforge_${TIMESTAMP}.dump"

log() {
  local line="[$(date -u +%FT%TZ)] $1"
  echo "${line}"
  if [[ -n "${BACKUP_LOG_FILE}" ]]; then
    mkdir -p "$(dirname "${BACKUP_LOG_FILE}")"
    echo "${line}" >> "${BACKUP_LOG_FILE}"
  fi
}

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

log "Starting PostgreSQL backup..."
pg_dump --format=custom --no-owner --no-acl --dbname="${DATABASE_URL}" --file="${ARCHIVE_PATH}"
chmod 600 "${ARCHIVE_PATH}"

# Verify custom-format archive table of contents before retaining or encrypting
pg_restore --list "${ARCHIVE_PATH}" > /dev/null
log "Archive integrity verified via pg_restore --list."

FINAL_FILE="${ARCHIVE_PATH}"
if [[ -n "${BACKUP_ENCRYPTION_KEY:-}" ]]; then
  ENC_PATH="${ARCHIVE_PATH}.enc"
  openssl enc -aes-256-cbc -salt -pbkdf2 -iter 200000 \
    -pass env:BACKUP_ENCRYPTION_KEY \
    -in "${ARCHIVE_PATH}" \
    -out "${ENC_PATH}"
  chmod 600 "${ENC_PATH}"
  rm -f "${ARCHIVE_PATH}"
  FINAL_FILE="${ENC_PATH}"
  log "Backup encrypted with AES-256-CBC (PBKDF2)."
fi

sha256sum "${FINAL_FILE}" > "${FINAL_FILE}.sha256"
chmod 600 "${FINAL_FILE}.sha256"

# Enforce retention policy
find "${BACKUP_DIR}" -type f \( -name 'skillforge_*.dump*' \) -mtime +"${RETENTION_DAYS}" -delete

log "Backup completed: $(basename "${FINAL_FILE}")"
