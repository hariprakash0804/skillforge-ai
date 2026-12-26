export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ORGANIZATION_ADMIN = 'ORGANIZATION_ADMIN',
  RECRUITER = 'RECRUITER',
  CANDIDATE = 'CANDIDATE',
}

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  SUSPENDED = 'SUSPENDED',
}

export enum OrganizationStatus {
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export enum MembershipStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  REMOVED = 'REMOVED',
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  website: string | null;
  status: OrganizationStatus;
  myRole?: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationMemberSummary {
  id: string;
  organizationId: string;
  userId: string;
  role: UserRole;
  status: MembershipStatus;
  joinedAt: string;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    status: UserStatus;
  };
}

export interface OrganizationInvitationSummary {
  id: string;
  organizationId: string;
  email: string;
  role: UserRole;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  invitedById: string;
  createdAt: string;
  devToken?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  expiresIn: string;
  user: AuthUser;
}

export interface OrganizationAuthResponse extends AuthTokenResponse {
  organization: {
    id: string;
    name: string;
    slug: string;
  };
}

export interface OrganizationLoginResponse extends AuthTokenResponse {
  organizationId: string | null;
}

export enum AssessmentStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export enum QuestionType {
  MCQ_SINGLE = 'MCQ_SINGLE',
  MCQ_MULTIPLE = 'MCQ_MULTIPLE',
  TRUE_FALSE = 'TRUE_FALSE',
  SHORT_ANSWER = 'SHORT_ANSWER',
  CODING = 'CODING',
}

export enum DifficultyLevel {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
  EXPERT = 'EXPERT',
}

export enum QuestionStatus {
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export enum AssessmentInvitationStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
  EXPIRED = 'EXPIRED',
  REVOKED = 'REVOKED',
}

export enum AttemptStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  SUBMITTED = 'SUBMITTED',
  EXPIRED = 'EXPIRED',
  EVALUATING = 'EVALUATING',
  EVALUATED = 'EVALUATED',
}

export enum EvaluationStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  PARTIAL = 'PARTIAL',
  FAILED = 'FAILED',
  BLOCKED = 'BLOCKED',
  NEEDS_REVIEW = 'NEEDS_REVIEW',
}

export enum EvaluationJobStatus {
  QUEUED = 'QUEUED',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  DEAD_LETTER = 'DEAD_LETTER',
}

export interface QuestionEvaluationSummary {
  id: string;
  evaluationId: string;
  questionId: string;
  questionTitle?: string;
  questionType?: QuestionType;
  status: EvaluationStatus;
  obtainedMarks: number;
  maximumMarks: number;
  feedback: string | null;
  isAiGenerated: boolean;
  needsHumanReview: boolean;
  executionDetails?: Record<string, unknown> | null;
  overriddenAt: string | null;
}

export interface EvaluationSummary {
  id: string;
  attemptId: string;
  assessmentId?: string;
  assessmentTitle?: string;
  candidateName?: string;
  candidateEmail?: string;
  status: EvaluationStatus;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  passed: boolean | null;
  startedAt: string | null;
  completedAt: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  errorMessage: string | null;
  questions?: QuestionEvaluationSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface CandidateProfileSummary {
  id: string;
  userId: string;
  headline: string | null;
  bio: string | null;
  phone: string | null;
  location: string | null;
  resumeUrl: string | null;
  portfolioUrl: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  skills: string[];
  education: Array<{ school: string; degree: string; year?: string }>;
  experience: Array<{ company: string; role: string; duration?: string; summary?: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentInvitationItem {
  id: string;
  assessmentId: string;
  candidateId: string | null;
  email: string;
  status: AssessmentInvitationStatus;
  invitedAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  assessment?: {
    id: string;
    title: string;
    description: string | null;
    durationMinutes: number;
    totalMarks: number;
    passingMarks: number;
    status: AssessmentStatus;
    organizationName?: string;
  };
}

export interface CandidateAttemptSummary {
  id: string;
  assessmentId: string;
  candidateId: string;
  invitationId: string | null;
  assessmentVersion: number;
  status: AttemptStatus;
  startedAt: string;
  submittedAt: string | null;
  expiresAt: string;
  durationSeconds: number;
  remainingSeconds: number;
  score: number | null;
  totalMarks: number;
  assessmentTitle?: string;
  instructions?: string | null;
  allowBackNavigation?: boolean;
}

export interface CandidateAnswerItem {
  questionId: string;
  answer: Record<string, unknown>;
  isFlagged: boolean;
  clientVersion: number;
  savedAt: string;
  submittedAt: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface QuestionOptionItem {
  id?: string;
  text: string;
  order: number;
}

export interface TestCaseItem {
  id?: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
  order: number;
}

export interface CodingConfig {
  inputFormat?: string;
  outputFormat?: string;
  constraints?: string;
  exampleInput?: string;
  exampleOutput?: string;
  supportedLanguages: string[];
  starterCode: Record<string, string>;
  timeLimitMs?: number;
  memoryLimitMb?: number;
}

export interface QuestionSummary {
  id: string;
  organizationId: string;
  createdById: string;
  title: string;
  description: string;
  type: QuestionType;
  difficulty: DifficultyLevel;
  category: string;
  tags: string[];
  marks: number;
  negativeMarks: number;
  estimatedTimeMinutes: number;
  explanation?: string | null;
  status: QuestionStatus;
  options: QuestionOptionItem[];
  testCases?: TestCaseItem[];
  answerKey?: Record<string, unknown> | null;
  codingConfig?: CodingConfig | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentSectionItem {
  id?: string;
  title: string;
  description?: string | null;
  order: number;
}

export interface AssessmentQuestionItem {
  id?: string;
  sectionId?: string | null;
  questionId: string;
  order: number;
  marksOverride?: number | null;
  question?: QuestionSummary;
}

export interface AssessmentSummary {
  id: string;
  organizationId: string;
  title: string;
  description: string | null;
  instructions: string | null;
  status: AssessmentStatus;
  durationMinutes: number;
  totalMarks: number;
  passingMarks: number;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  allowBackNavigation: boolean;
  maxAttempts: number;
  startsAt: string | null;
  endsAt: string | null;
  createdById: string;
  publishedAt: string | null;
  questionCount?: number;
  sections?: AssessmentSectionItem[];
  questions?: AssessmentQuestionItem[];
  createdAt: string;
  updatedAt: string;
}

export interface HealthCheckResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  environment: string;
  database: {
    status: 'connected' | 'disconnected' | 'unconfigured';
    message?: string;
  };
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error: string;
  timestamp: string;
  path: string;
}
