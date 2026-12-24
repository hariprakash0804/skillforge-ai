import type {
  EvaluationStatus,
  EvaluationSummary,
  PaginatedResponse,
} from '@skillforge/shared-types';
import { apiRequest } from '@/lib/api-client';

export async function listCandidateResults(): Promise<EvaluationSummary[]> {
  return apiRequest('/candidates/me/results');
}

export async function getEvaluationById(evaluationId: string): Promise<EvaluationSummary> {
  return apiRequest(`/evaluations/${evaluationId}`);
}

export async function triggerAttemptEvaluation(attemptId: string): Promise<EvaluationSummary> {
  return apiRequest(`/attempts/${attemptId}/evaluate`, { method: 'POST' });
}

export async function listOrgEvaluations(
  orgId: string,
  status?: EvaluationStatus,
): Promise<PaginatedResponse<EvaluationSummary>> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiRequest(`/organizations/${orgId}/evaluations${qs}`);
}

export async function getOrgEvaluation(
  orgId: string,
  evaluationId: string,
): Promise<EvaluationSummary> {
  return apiRequest(`/organizations/${orgId}/evaluations/${evaluationId}`);
}

export async function overrideQuestionScore(
  orgId: string,
  evaluationId: string,
  questionEvaluationId: string,
  payload: { obtainedMarks: number; feedback?: string },
): Promise<EvaluationSummary> {
  return apiRequest(
    `/organizations/${orgId}/evaluations/${evaluationId}/questions/${questionEvaluationId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
}

export async function markEvaluationReviewed(
  orgId: string,
  evaluationId: string,
  reviewNotes?: string,
): Promise<EvaluationSummary> {
  return apiRequest(`/organizations/${orgId}/evaluations/${evaluationId}/review`, {
    method: 'POST',
    body: JSON.stringify({ reviewNotes }),
  });
}
