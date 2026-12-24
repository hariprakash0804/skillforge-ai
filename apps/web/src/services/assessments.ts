import type {
  AssessmentStatus,
  AssessmentSummary,
  CodingConfig,
  DifficultyLevel,
  PaginatedResponse,
  QuestionOptionItem,
  QuestionSummary,
  QuestionType,
  TestCaseItem,
} from '@skillforge/shared-types';
import { apiRequest } from '@/lib/api-client';

export interface QuestionPayload {
  title: string;
  description: string;
  type: QuestionType;
  difficulty: DifficultyLevel;
  category: string;
  tags: string[];
  marks: number;
  negativeMarks: number;
  estimatedTimeMinutes: number;
  explanation?: string;
  answerKey?: Record<string, unknown>;
  codingConfig?: CodingConfig;
  options?: QuestionOptionItem[];
  testCases?: TestCaseItem[];
}

export interface AssessmentSectionPayload {
  clientKey?: string;
  title: string;
  description?: string;
  order: number;
}

export interface AssessmentQuestionPayload {
  questionId: string;
  sectionClientKey?: string;
  order: number;
  marksOverride?: number;
}

export interface AssessmentPayload {
  title: string;
  description?: string;
  instructions?: string;
  durationMinutes: number;
  passingMarks: number;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  allowBackNavigation: boolean;
  maxAttempts: number;
  startsAt?: string | null;
  endsAt?: string | null;
  sections?: AssessmentSectionPayload[];
  questions?: AssessmentQuestionPayload[];
}

function toQueryString(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') sp.set(k, String(v));
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export async function listQuestions(
  orgId: string,
  params: {
    page?: number;
    limit?: number;
    search?: string;
    type?: QuestionType;
    difficulty?: DifficultyLevel;
    category?: string;
    tags?: string;
  } = {},
): Promise<PaginatedResponse<QuestionSummary>> {
  return apiRequest(`/organizations/${orgId}/questions${toQueryString(params)}`);
}

export async function getQuestion(orgId: string, questionId: string): Promise<QuestionSummary> {
  return apiRequest(`/organizations/${orgId}/questions/${questionId}`);
}

export async function createQuestion(
  orgId: string,
  payload: QuestionPayload,
): Promise<QuestionSummary> {
  return apiRequest(`/organizations/${orgId}/questions`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateQuestion(
  orgId: string,
  questionId: string,
  payload: Partial<QuestionPayload>,
): Promise<QuestionSummary> {
  return apiRequest(`/organizations/${orgId}/questions/${questionId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function archiveQuestion(
  orgId: string,
  questionId: string,
): Promise<{ message: string }> {
  return apiRequest(`/organizations/${orgId}/questions/${questionId}`, {
    method: 'DELETE',
  });
}

export async function listQuestionCategories(orgId: string): Promise<string[]> {
  return apiRequest(`/organizations/${orgId}/questions/categories`);
}

export async function listAssessments(
  orgId: string,
  params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: AssessmentStatus;
    sortBy?: string;
    sortOrder?: string;
  } = {},
): Promise<PaginatedResponse<AssessmentSummary>> {
  return apiRequest(`/organizations/${orgId}/assessments${toQueryString(params)}`);
}

export async function getAssessment(
  orgId: string,
  assessmentId: string,
): Promise<AssessmentSummary> {
  return apiRequest(`/organizations/${orgId}/assessments/${assessmentId}`);
}

export async function createAssessment(
  orgId: string,
  payload: AssessmentPayload,
): Promise<AssessmentSummary> {
  return apiRequest(`/organizations/${orgId}/assessments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAssessment(
  orgId: string,
  assessmentId: string,
  payload: Partial<AssessmentPayload>,
): Promise<AssessmentSummary> {
  return apiRequest(`/organizations/${orgId}/assessments/${assessmentId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function publishAssessment(
  orgId: string,
  assessmentId: string,
): Promise<AssessmentSummary> {
  return apiRequest(`/organizations/${orgId}/assessments/${assessmentId}/publish`, {
    method: 'POST',
  });
}

export async function archiveAssessment(
  orgId: string,
  assessmentId: string,
): Promise<{ message: string }> {
  return apiRequest(`/organizations/${orgId}/assessments/${assessmentId}/archive`, {
    method: 'POST',
  });
}

export async function duplicateAssessment(
  orgId: string,
  assessmentId: string,
): Promise<AssessmentSummary> {
  return apiRequest(`/organizations/${orgId}/assessments/${assessmentId}/duplicate`, {
    method: 'POST',
  });
}
