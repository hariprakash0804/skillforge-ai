-- CreateEnum
CREATE TYPE "EvaluationStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'PARTIAL', 'FAILED', 'BLOCKED', 'NEEDS_REVIEW');

-- CreateEnum
CREATE TYPE "EvaluationJobStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'DEAD_LETTER');

-- CreateTable
CREATE TABLE "evaluations" (
    "id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "status" "EvaluationStatus" NOT NULL DEFAULT 'PENDING',
    "total_marks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "obtained_marks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "percentage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "passed" BOOLEAN,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMP(3),
    "review_notes" TEXT,
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_evaluations" (
    "id" UUID NOT NULL,
    "evaluation_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "status" "EvaluationStatus" NOT NULL DEFAULT 'PENDING',
    "obtained_marks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "maximum_marks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "feedback" TEXT,
    "is_ai_generated" BOOLEAN NOT NULL DEFAULT false,
    "needs_human_review" BOOLEAN NOT NULL DEFAULT false,
    "execution_details" JSONB,
    "overridden_by_id" UUID,
    "overridden_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "question_evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluation_jobs" (
    "id" UUID NOT NULL,
    "evaluation_id" UUID NOT NULL,
    "status" "EvaluationJobStatus" NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 3,
    "scheduled_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evaluation_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "evaluations_attempt_id_key" ON "evaluations"("attempt_id");

-- CreateIndex
CREATE INDEX "evaluations_status_idx" ON "evaluations"("status");

-- CreateIndex
CREATE INDEX "evaluations_created_at_idx" ON "evaluations"("created_at");

-- CreateIndex
CREATE INDEX "question_evaluations_evaluation_id_idx" ON "question_evaluations"("evaluation_id");

-- CreateIndex
CREATE INDEX "question_evaluations_question_id_idx" ON "question_evaluations"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "question_evaluations_evaluation_id_question_id_key" ON "question_evaluations"("evaluation_id", "question_id");

-- CreateIndex
CREATE INDEX "evaluation_jobs_evaluation_id_idx" ON "evaluation_jobs"("evaluation_id");

-- CreateIndex
CREATE INDEX "evaluation_jobs_status_idx" ON "evaluation_jobs"("status");

-- CreateIndex
CREATE INDEX "evaluation_jobs_scheduled_at_idx" ON "evaluation_jobs"("scheduled_at");

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_evaluations" ADD CONSTRAINT "question_evaluations_evaluation_id_fkey" FOREIGN KEY ("evaluation_id") REFERENCES "evaluations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_jobs" ADD CONSTRAINT "evaluation_jobs_evaluation_id_fkey" FOREIGN KEY ("evaluation_id") REFERENCES "evaluations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
