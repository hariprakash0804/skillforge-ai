-- AlterTable
ALTER TABLE "evaluation_jobs" ADD COLUMN     "idempotency_key" TEXT,
ADD COLUMN     "lease_expires_at" TIMESTAMP(3),
ADD COLUMN     "locked_at" TIMESTAMP(3),
ADD COLUMN     "locked_by" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "evaluation_jobs_idempotency_key_key" ON "evaluation_jobs"("idempotency_key");

-- CreateIndex
CREATE INDEX "evaluation_jobs_lease_expires_at_idx" ON "evaluation_jobs"("lease_expires_at");
