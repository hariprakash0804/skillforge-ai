import type {
  AssessmentInvitationItem,
  CandidateAnswerItem,
  CandidateAttemptSummary,
  CandidateProfileSummary,
  QuestionSummary,
} from '@skillforge/shared-types';
import { apiRequest } from '@/lib/api-client';

export interface AttemptQuestionEntry {
  questionId: string;
  sectionId: string | null;
  order: number;
  marks: number;
  question: QuestionSummary;
}

export async function getCandidateProfile(): Promise<CandidateProfileSummary> {
  return apiRequest('/candidates/me');
}

export async function updateCandidateProfile(
  payload: Partial<Omit<CandidateProfileSummary, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>,
): Promise<CandidateProfileSummary> {
  return apiRequest('/candidates/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function uploadCandidateResumeMetadata(payload: {
  fileName: string;
  contentType: string;
  sizeBytes: number;
}): Promise<{ profile: CandidateProfileSummary; note: string }> {
  return apiRequest('/candidates/me/resume', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteCandidateResume(): Promise<CandidateProfileSummary> {
  return apiRequest('/candidates/me/resume', { method: 'DELETE' });
}

export async function listCandidateInvitations(): Promise<AssessmentInvitationItem[]> {
  return apiRequest('/candidates/me/invitations');
}

export async function acceptCandidateInvitation(
  invitationId: string,
): Promise<AssessmentInvitationItem> {
  return apiRequest(`/invitations/${invitationId}/accept`, { method: 'POST' });
}

export async function declineCandidateInvitation(
  invitationId: string,
): Promise<AssessmentInvitationItem> {
  return apiRequest(`/invitations/${invitationId}/decline`, { method: 'POST' });
}

export async function getCandidateAssessmentsAndAttempts(): Promise<{
  invitations: AssessmentInvitationItem[];
  attempts: CandidateAttemptSummary[];
}> {
  return apiRequest('/candidates/me/assessments');
}

export async function startAssessmentAttempt(
  assessmentId: string,
): Promise<CandidateAttemptSummary> {
  return apiRequest(`/candidate/assessments/${assessmentId}/start`, { method: 'POST' });
}

export async function getAttemptDetails(attemptId: string): Promise<CandidateAttemptSummary> {
  return apiRequest(`/candidate/attempts/${attemptId}`);
}

export async function getAttemptQuestions(attemptId: string): Promise<{
  attempt: CandidateAttemptSummary;
  questions: AttemptQuestionEntry[];
  answers: CandidateAnswerItem[];
}> {
  return apiRequest(`/candidate/attempts/${attemptId}/questions`);
}

export async function saveAttemptAnswer(
  attemptId: string,
  questionId: string,
  answer: Record<string, unknown>,
  clientVersion?: number,
): Promise<CandidateAnswerItem> {
  return apiRequest(`/candidate/attempts/${attemptId}/answers/${questionId}`, {
    method: 'PUT',
    body: JSON.stringify({ answer, clientVersion }),
  });
}

export async function toggleAttemptFlag(
  attemptId: string,
  questionId: string,
): Promise<CandidateAnswerItem> {
  return apiRequest(`/candidate/attempts/${attemptId}/flag/${questionId}`, {
    method: 'POST',
  });
}

export async function submitAttempt(attemptId: string): Promise<CandidateAttemptSummary> {
  return apiRequest(`/candidate/attempts/${attemptId}/submit`, { method: 'POST' });
}

export async function getAttemptStatus(attemptId: string): Promise<{
  attemptId: string;
  status: string;
  expiresAt: string;
  remainingSeconds: number;
  submittedAt: string | null;
}> {
  return apiRequest(`/candidate/attempts/${attemptId}/status`);
}
