import type { DifficultyLevel, QuestionType } from '@skillforge/shared-types';
import { apiRequest } from '@/lib/api-client';

export interface GeneratedQuestion {
  title: string;
  description: string;
  type: QuestionType;
  difficulty: DifficultyLevel;
  category: string;
  tags: string[];
  marks: number;
  estimatedTimeMinutes: number;
  explanation?: string;
  options?: Array<{ text: string; order: number }>;
  answerKey?: Record<string, unknown>;
  isDraft: true;
  isDuplicate: boolean;
}

export async function generateQuestions(
  orgId: string,
  payload: {
    topic: string;
    skills?: string[];
    difficulty: DifficultyLevel;
    questionTypes: QuestionType[];
    count: number;
    experienceLevel?: string;
    context?: string;
  },
): Promise<{
  provider: string;
  model: string;
  requiresHumanReview: boolean;
  generatedAt: string;
  questions: GeneratedQuestion[];
}> {
  return apiRequest(`/organizations/${orgId}/ai/generate-questions`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function generateAssessmentBlueprint(
  orgId: string,
  payload: {
    title: string;
    skills: string[];
    experienceLevel: string;
    durationMinutes: number;
    totalMarks: number;
    questionCount: number;
    questionTypes: QuestionType[];
  },
): Promise<{
  provider: string;
  model: string;
  requiresHumanReview: boolean;
  status: string;
  blueprint: {
    title: string;
    description: string;
    durationMinutes: number;
    totalMarks: number;
    passingMarks: number;
    sections: Array<{
      title: string;
      description: string;
      order: number;
      suggestedQuestionCount: number;
    }>;
  };
}> {
  return apiRequest(`/organizations/${orgId}/ai/generate-assessment`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function analyzeOrgPerformance(
  orgId: string,
  assessmentId?: string,
): Promise<{
  provider: string;
  model: string;
  generatedAt: string;
  confidence: number;
  evidence: { evaluationCount: number; averagePercentage: number | null; passRate: number | null };
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
}> {
  return apiRequest(`/organizations/${orgId}/ai/analyze-performance`, {
    method: 'POST',
    body: JSON.stringify({ assessmentId }),
  });
}

export async function getOrgAiUsage(orgId: string): Promise<{
  dailyLimit: number;
  usedToday: number;
  totalRequests: number;
  totalTokens: number;
  totalEstimatedCostUsd: number;
  byFeature: Record<string, number>;
  recentLogs: Array<{
    id: string;
    provider: string;
    model: string;
    feature: string;
    totalTokens: number;
    status: string;
    createdAt: string;
  }>;
}> {
  return apiRequest(`/organizations/${orgId}/ai/usage`);
}

export interface InterviewSessionDto {
  id: string;
  title: string;
  topic: string;
  difficulty: DifficultyLevel;
  isPractice: boolean;
  status: string;
  startedAt: string;
  completedAt: string | null;
  messages?: Array<{ id: string; role: string; content: string; createdAt: string }>;
  feedback?: {
    id: string;
    overallSummary: string;
    strengths: string[];
    weaknesses: string[];
    recommendations: string[];
    provider: string;
    model: string;
    confidence: number;
    generatedAt: string;
  } | null;
}

export async function createInterview(payload: {
  title: string;
  topic: string;
  difficulty: DifficultyLevel;
}): Promise<InterviewSessionDto> {
  return apiRequest('/interviews', { method: 'POST', body: JSON.stringify(payload) });
}

export async function listInterviews(): Promise<InterviewSessionDto[]> {
  return apiRequest('/interviews');
}

export async function getInterview(id: string): Promise<InterviewSessionDto> {
  return apiRequest(`/interviews/${id}`);
}

export async function sendInterviewMessage(
  id: string,
  content: string,
): Promise<{ message: { id: string; role: string; content: string; createdAt: string } }> {
  return apiRequest(`/interviews/${id}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export async function completeInterview(id: string) {
  return apiRequest(`/interviews/${id}/complete`, { method: 'POST' });
}

export async function getInterviewFeedback(id: string) {
  return apiRequest<NonNullable<InterviewSessionDto['feedback']>>(`/interviews/${id}/feedback`);
}
