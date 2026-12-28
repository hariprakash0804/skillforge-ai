-- Phase 18 Stage 18.3: Additive composite indexes for hot analytics, audit, assessment, and worker queries.
-- Non-destructive migration; safe to deploy without table rewrites on small/medium tables.

CREATE INDEX IF NOT EXISTS "audit_logs_organization_id_created_at_idx"
  ON "audit_logs"("organization_id", "created_at");

CREATE INDEX IF NOT EXISTS "assessments_organization_id_status_created_at_idx"
  ON "assessments"("organization_id", "status", "created_at");

CREATE INDEX IF NOT EXISTS "assessment_attempts_assessment_id_started_at_idx"
  ON "assessment_attempts"("assessment_id", "started_at");

CREATE INDEX IF NOT EXISTS "assessment_attempts_candidate_id_status_idx"
  ON "assessment_attempts"("candidate_id", "status");

CREATE INDEX IF NOT EXISTS "evaluations_status_created_at_idx"
  ON "evaluations"("status", "created_at");

CREATE INDEX IF NOT EXISTS "evaluation_jobs_status_scheduled_at_idx"
  ON "evaluation_jobs"("status", "scheduled_at");

CREATE INDEX IF NOT EXISTS "ai_usage_logs_organization_id_created_at_idx"
  ON "ai_usage_logs"("organization_id", "created_at");
