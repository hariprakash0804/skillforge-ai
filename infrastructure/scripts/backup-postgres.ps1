# ==============================================================================
# SkillForge AI — Automated PostgreSQL Backup Script (Windows PowerShell)
# Uses pg_dump custom format (-Fc), optional OpenSSL AES-256-CBC (PBKDF2)
# encryption, SHA-256 sidecar checksum, pg_restore --list integrity check,
# optional execution log file, and configurable retention cleanup.
# Never logs DATABASE_URL or encryption passphrases.
# ==============================================================================
param(
  [string]$BackupDir = ".\backups\postgres",
  [int]$RetentionDays = 14,
  [string]$LogFile = $env:BACKUP_LOG_FILE
)

$ErrorActionPreference = "Stop"

function Write-BackupLog {
  param([string]$Message)
  $stamp = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
  $line = "[$stamp] $Message"
  Write-Output $line
  if ($LogFile) {
    $logDir = Split-Path -Parent $LogFile
    if ($logDir) { New-Item -ItemType Directory -Force -Path $logDir | Out-Null }
    Add-Content -Path $LogFile -Value $line -Encoding UTF8
  }
}

if (-not $env:DATABASE_URL) {
  throw "DATABASE_URL environment variable is required."
}

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$archivePath = Join-Path $BackupDir "skillforge_$timestamp.dump"

Write-BackupLog "Starting PostgreSQL custom-format backup..."
& pg_dump --format=custom --no-owner --no-acl --dbname=$env:DATABASE_URL --file=$archivePath
if ($LASTEXITCODE -ne 0) {
  Write-BackupLog "ERROR: pg_dump failed with exit code $LASTEXITCODE"
  throw "pg_dump failed with exit code $LASTEXITCODE"
}

& pg_restore --list $archivePath | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-BackupLog "ERROR: pg_restore --list integrity check failed"
  throw "pg_restore --list integrity check failed"
}
Write-BackupLog "Archive integrity verified via pg_restore --list."

$finalFile = $archivePath
if ($env:BACKUP_ENCRYPTION_KEY) {
  $openssl = Get-Command openssl -ErrorAction SilentlyContinue
  if (-not $openssl) {
    Remove-Item -Force -ErrorAction SilentlyContinue $archivePath
    Write-BackupLog "ERROR: BACKUP_ENCRYPTION_KEY is set but openssl is not installed."
    throw "BACKUP_ENCRYPTION_KEY is set but openssl is not installed."
  }
  $encPath = "$archivePath.enc"
  & openssl enc -aes-256-cbc -salt -pbkdf2 -iter 200000 -pass env:BACKUP_ENCRYPTION_KEY -in $archivePath -out $encPath
  if ($LASTEXITCODE -ne 0) {
    Remove-Item -Force -ErrorAction SilentlyContinue $archivePath
    Remove-Item -Force -ErrorAction SilentlyContinue $encPath
    Write-BackupLog "ERROR: OpenSSL encryption failed with exit code $LASTEXITCODE"
    throw "OpenSSL encryption failed with exit code $LASTEXITCODE"
  }
  Remove-Item -Force $archivePath
  $finalFile = $encPath
  Write-BackupLog "Backup encrypted with AES-256-CBC (PBKDF2)."
}

$hash = (Get-FileHash -Path $finalFile -Algorithm SHA256).Hash.ToLower()
"$hash  $(Split-Path -Leaf $finalFile)" | Set-Content -Path "$finalFile.sha256" -Encoding Ascii

Get-ChildItem -Path $BackupDir -Filter "skillforge_*.dump*" |
  Where-Object { $_.LastWriteTimeUtc -lt (Get-Date).ToUniversalTime().AddDays(-$RetentionDays) } |
  Remove-Item -Force

Write-BackupLog "Backup completed and verified: $(Split-Path -Leaf $finalFile)"
