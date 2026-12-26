# ==============================================================================
# SkillForge AI — Automated PostgreSQL Backup Script (Windows PowerShell)
# Uses pg_dump custom format (-Fc), SHA-256 sidecar checksum, integrity check
# via pg_restore --list, and retention cleanup. Never logs DATABASE_URL.
# ==============================================================================
param(
  [string]$BackupDir = ".\backups\postgres",
  [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"

if (-not $env:DATABASE_URL) {
  throw "DATABASE_URL environment variable is required."
}

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$archivePath = Join-Path $BackupDir "skillforge_$timestamp.dump"

Write-Output "[$timestamp] Starting PostgreSQL backup..."
& pg_dump --format=custom --no-owner --no-acl --dbname=$env:DATABASE_URL --file=$archivePath
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed with exit code $LASTEXITCODE" }

& pg_restore --list $archivePath | Out-Null
if ($LASTEXITCODE -ne 0) { throw "pg_restore --list integrity check failed" }

$hash = (Get-FileHash -Path $archivePath -Algorithm SHA256).Hash.ToLower()
"$hash  $(Split-Path -Leaf $archivePath)" | Set-Content -Path "$archivePath.sha256" -Encoding Ascii

Get-ChildItem -Path $BackupDir -Filter "skillforge_*.dump*" |
  Where-Object { $_.LastWriteTimeUtc -lt (Get-Date).ToUniversalTime().AddDays(-$RetentionDays) } |
  Remove-Item -Force

Write-Output "[$timestamp] Backup completed and verified: $(Split-Path -Leaf $archivePath)"
