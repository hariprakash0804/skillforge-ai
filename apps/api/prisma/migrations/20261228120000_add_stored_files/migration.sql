-- Additive migration: private file metadata & malware scan lifecycle tracking
CREATE TYPE "FileScanStatus" AS ENUM ('PENDING', 'SCANNING', 'CLEAN', 'INFECTED', 'FAILED', 'SKIPPED_DEV');

CREATE TABLE "stored_files" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "namespace" TEXT NOT NULL,
    "owner_id" UUID NOT NULL,
    "organization_id" UUID,
    "provider" TEXT NOT NULL,
    "object_key" TEXT NOT NULL,
    "safe_file_name" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "scan_status" "FileScanStatus" NOT NULL DEFAULT 'PENDING',
    "scan_signature" TEXT,
    "scan_error" TEXT,
    "quarantined" BOOLEAN NOT NULL DEFAULT false,
    "scanned_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stored_files_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "stored_files_object_key_key" ON "stored_files"("object_key");
CREATE INDEX "stored_files_owner_id_namespace_deleted_at_idx" ON "stored_files"("owner_id", "namespace", "deleted_at");
CREATE INDEX "stored_files_organization_id_namespace_deleted_at_idx" ON "stored_files"("organization_id", "namespace", "deleted_at");
CREATE INDEX "stored_files_owner_id_sha256_idx" ON "stored_files"("owner_id", "sha256");
CREATE INDEX "stored_files_scan_status_idx" ON "stored_files"("scan_status");

ALTER TABLE "candidate_profiles" ADD COLUMN "resume_file_id" UUID;
CREATE INDEX "candidate_profiles_resume_file_id_idx" ON "candidate_profiles"("resume_file_id");

ALTER TABLE "candidate_profiles" ADD CONSTRAINT "candidate_profiles_resume_file_id_fkey"
    FOREIGN KEY ("resume_file_id") REFERENCES "stored_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_owner_id_fkey"
    FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
