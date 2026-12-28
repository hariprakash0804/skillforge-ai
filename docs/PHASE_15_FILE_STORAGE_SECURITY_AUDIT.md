# SkillForge AI — Phase 15: Private File Storage & Malware Scanning Security Audit

**Date:** 2026-12-28  
**Scope:** Stages 15.1 (Private File Storage) and 15.2 (Malware Scanning)  
**Git Base Commit:** `dc86e4a`

> **Verification Status Distinction:**
> - **Code & Local Unit Tests:** `IMPLEMENTED` and `LOCALLY TESTED` (`23/23` API suites, `146/146` tests passing, `tsc --noEmit`, `nest build`, `prisma validate`, `prisma generate`).
> - **Live S3 / Cloudflare R2 Private Bucket:** `EXTERNAL INFRA REQUIRED` / `NOT TESTED` (no live bucket credentials provisioned in this environment).
> - **Live ClamAV `clamd` Daemon:** `EXTERNAL INFRA REQUIRED` / `NOT TESTED` (TCP `INSTREAM` protocol verified against an ephemeral local mock TCP server, not a live `clamd` container).
> - **Database Migration Deployment:** Additive migration file created at [migration.sql](file:///d:/skillforge-ai/apps/api/prisma/migrations/20261228120000_add_stored_files/migration.sql); `NOT APPLIED` to staging/production Neon database (run `prisma migrate deploy` during controlled rollout).

---

## 1. Critical Gap Identified & Remediated
Prior to Phase 15, `StorageModule` existed in `apps/api/src/storage/` but was **not wired into `CandidateController` or `CandidateService`**:
- `POST /api/v1/candidates/me/resume` accepted metadata only (`dev-storage://` placeholder string) with zero binary validation, zero malware scanning, zero duplicate detection, and zero audit logging.
- `DELETE /api/v1/candidates/me/resume` cleared `resumeUrl` only and never deleted stored objects.
- No authorized candidate or organization resume download endpoints existed.
- No `StoredFile` metadata model existed to track `PENDING`, `SCANNING`, `CLEAN`, `INFECTED`, `FAILED`, or `SKIPPED_DEV` states.

---

## 2. Phase 15.1 — Private File Storage Implementation

### Database Model (`apps/api/prisma/schema.prisma`)
- Added `enum FileScanStatus`: `PENDING`, `SCANNING`, `CLEAN`, `INFECTED`, `FAILED`, `SKIPPED_DEV`.
- Added `model StoredFile` (table `stored_files`): `id`, `namespace`, `ownerId`, nullable `organizationId`, `provider`, unique `objectKey`, `safeFileName`, `contentType`, `sizeBytes`, `sha256`, `scanStatus`, `scanSignature`, `scanError`, `quarantined`, `scannedAt`, `deletedAt`, timestamps, and indexes on `[ownerId, namespace, deletedAt]`, `[organizationId, namespace, deletedAt]`, `[ownerId, sha256]`, `[scanStatus]`.
- Added nullable `resumeFileId` FK (`onDelete: SetNull`) on `CandidateProfile`.

### Security Controls Verified
| Control | Implementation | Status |
| :--- | :--- | :---: |
| Local private dev storage | `LocalStorageProvider` (`0o600` files, `0o700` dirs, canonical root-prefix path traversal check) | **LOCALLY TESTED** |
| Private S3-compatible storage | `S3StorageProvider` (zero-SDK AWS SigV4 for R2/S3/B2/MinIO; never sets public ACLs) | **LOCALLY TESTED** (unit) / **NOT TESTED** (live) |
| Randomized storage keys | `buildPrivateObjectKey()` → `<ns>/<ownerId>/<uuid>-<randomHex>.<ext>` | **LOCALLY TESTED** |
| Size limit | `MAX_UPLOAD_BYTES` (default `10 MB`) enforced in both `FileInterceptor` and `validateUploadedDocument()` | **LOCALLY TESTED** |
| Extension + MIME + magic bytes | Allowlist `.pdf` (`%PDF-`), `.doc` (OLE2 CFBF), `.docx` (ZIP/OOXML); spoofed MIME rejected | **LOCALLY TESTED** |
| Filename & header sanitization | `sanitizeFileName()`, `buildContentDisposition()` (`attachment`, CRLF/quote stripped), `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store` | **LOCALLY TESTED** |
| SHA-256 duplicate handling | `CandidateService.uploadResumeFile()` reuses existing active `CLEAN` / `SKIPPED_DEV` `StoredFile` with identical `ownerId` + `sha256` | **LOCALLY TESTED** |
| Download authorization & tenant isolation | Candidate downloads own resume only (`GET /candidates/me/resume/download`); org recruiter/admin downloads only candidates invited to or attempting an assessment in **that** organization (`GET /organizations/:id/candidates/:candidateId/resume/download`) | **LOCALLY TESTED** |
| Short-lived signed URLs | `S3StorageProvider.getSignedDownloadUrl()` clamps TTL strictly to `60–900s` with `response-content-disposition=attachment` | **LOCALLY TESTED** |
| File deletion & lifecycle | `DELETE /candidates/me/resume` soft-deletes `StoredFile`, deletes underlying private object, clears profile pointer | **LOCALLY TESTED** |
| Audit logging | Records `CANDIDATE_RESUME_UPLOADED`, `CANDIDATE_RESUME_DUPLICATE_REUSED`, `CANDIDATE_RESUME_REJECTED_MALWARE`, `CANDIDATE_RESUME_SCAN_FAILED`, `CANDIDATE_RESUME_DOWNLOADED`, `ORG_CANDIDATE_RESUME_DOWNLOADED`, `CANDIDATE_RESUME_DELETED` | **LOCALLY TESTED** |

### API Endpoints
- `POST /api/v1/candidates/me/resume` (`multipart/form-data`, field `file`, throttled `15/min`)
- `GET /api/v1/candidates/me/resume/status` (safe metadata only — never exposes `objectKey`)
- `GET /api/v1/candidates/me/resume/download` (JSON presigned URL for S3/R2 or authorized binary stream for local dev)
- `GET /api/v1/organizations/:id/candidates/:candidateId/resume/download` (`OrgMembershipGuard` + `ORGANIZATION_ADMIN`/`RECRUITER` + assessment-relationship check)
- `DELETE /api/v1/candidates/me/resume`

---

## 3. Phase 15.2 — Malware Scanning (ClamAV)

- **Protocol:** `ClamAvScannerService` streams buffers over TCP `zINSTREAM\0` in 64 KB chunks with configurable `CLAMAV_HOST`, `CLAMAV_PORT` (default `3310`), and `CLAMAV_TIMEOUT_MS` (default `10000`).
- **Fail-Closed Policy:** When `MALWARE_SCAN_REQUIRED=true` (automatic default in `NODE_ENV=production`), unconfigured or unreachable ClamAV returns `ERROR` and rejects uploads with HTTP `503 Service Unavailable`.
- **Infected File Rejection:** `INFECTED` responses (`FOUND`) reject the upload with HTTP `400`, never write the payload to active private storage, and record `CANDIDATE_RESUME_REJECTED_MALWARE` audit event.
- **Download Gate:** `StorageService.assertDownloadPermitted()` blocks downloads for `PENDING`/`SCANNING` (`409 Conflict`), `INFECTED` (`403 Forbidden`), and `FAILED`/`ERROR` (`503 Service Unavailable`). Only `CLEAN` (or `SKIPPED_DEV` when scanning is explicitly disabled outside production) may be downloaded.
- **Tests:**
  - [clamav-scanner.spec.ts](file:///d:/skillforge-ai/apps/api/src/storage/clamav-scanner.spec.ts) (5 tests via ephemeral local mock TCP `clamd` server): `OK` → `CLEAN`, harmless EICAR `FOUND` → `INFECTED`, malformed reply → `ERROR`, unreachable port → `ERROR`, missing host when required → `ERROR`.
  - [storage.service.spec.ts](file:///d:/skillforge-ai/apps/api/src/storage/storage.service.spec.ts) (9 tests): env validation, magic bytes/spoofed MIME/oversized/extension mismatch, sanitization/keys, traversal blocking, clean local storage, EICAR rejection, fail-closed `503`, SigV4 URL clamping, and download gate.
  - [candidate.service.spec.ts](file:///d:/skillforge-ai/apps/api/src/candidates/candidate.service.spec.ts) (+6 new tests): clean upload + audit, SHA-256 deduplication, malware/scanner outage audit logging, cross-tenant IDOR denial, authorized invited-org download, and delete object + audit.

---

## 4. Remaining External Steps Before Production
1. Provision a private S3-compatible bucket (e.g., Cloudflare R2 with public access disabled, versioning/lifecycle rules enabled) and configure `STORAGE_PROVIDER=s3`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_SIGNED_URL_TTL_SECONDS=300`.
2. Provision an isolated ClamAV (`clamav/clamav`) daemon on a private internal network and configure `CLAMAV_HOST`, `CLAMAV_PORT=3310`, `MALWARE_SCAN_REQUIRED=true`.
3. Apply the additive migration `20261228120000_add_stored_files` to staging Neon via `prisma migrate deploy` using `DIRECT_URL`.
4. Run live EICAR + clean PDF upload/download tests against staging and verify presigned URL expiration and cross-tenant `403` denial.
5. Note: Legacy `CandidateService.recordResumeUpload()` metadata-only method remains temporarily deprecated for internal backward compatibility; no controller route exposes it.
