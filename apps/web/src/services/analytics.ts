import { apiRequest, getAccessToken } from '@/lib/api-client';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export interface OrgAnalyticsOverview {
  periodDays: number;
  totalAssessments: number;
  totalInvited: number;
  totalAttempts: number;
  completedAttempts: number;
  completionRate: number;
  averageScore: number;
  passFail: Array<{ name: string; value: number }>;
  scoreDistribution: Array<{ range: string; count: number }>;
  aiRequests: number;
}

export async function getOrgAnalytics(orgId: string, days = 30): Promise<OrgAnalyticsOverview> {
  return apiRequest(`/organizations/${orgId}/analytics/overview?days=${days}`);
}

export async function getCandidateAnalytics(): Promise<{
  totalCompleted: number;
  averageScore: number;
  bestScore: number;
  passedCount: number;
  trend: Array<{ assessment: string; percentage: number; date: string }>;
}> {
  return apiRequest('/candidates/me/analytics');
}

export async function getAdminOverview(): Promise<{
  totalUsers: number;
  totalCandidates: number;
  totalRecruiters: number;
  totalOrganizations: number;
  activeOrganizations: number;
  totalAssessments: number;
  totalAttempts: number;
  completedEvaluations: number;
  failedJobs: number;
  aiUsageCount: number;
}> {
  return apiRequest('/admin/overview');
}

export async function getAdminMonitoring(): Promise<{
  uptimeSeconds: number;
  database: string;
  aiProvider: string;
  judge0Configured: boolean;
  queue: {
    queued: number;
    running: number;
    failed: number;
    deadLetter: number;
    activeLeases: number;
  };
  timestamp: string;
}> {
  return apiRequest('/admin/monitoring');
}

export async function listAdminOrganizations(search = '') {
  const qs = search ? `?search=${encodeURIComponent(search)}` : '';
  return apiRequest<{
    items: Array<{
      id: string;
      name: string;
      slug: string;
      status: string;
      createdAt: string;
      _count: { members: number; assessments: number };
    }>;
    total: number;
  }>(`/admin/organizations${qs}`);
}

export async function updateAdminOrgStatus(orgId: string, status: string) {
  return apiRequest(`/admin/organizations/${orgId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function listAdminUsers(search = '', role = '') {
  const sp = new URLSearchParams();
  if (search) sp.set('search', search);
  if (role) sp.set('role', role);
  const qs = sp.toString() ? `?${sp.toString()}` : '';
  return apiRequest<{
    items: Array<{
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      role: string;
      status: string;
      _count: { memberships: number };
    }>;
    total: number;
  }>(`/admin/users${qs}`);
}

export async function updateAdminUserStatus(userId: string, status: string) {
  return apiRequest(`/admin/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function downloadAuthenticatedCsv(path: string, filename: string): Promise<void> {
  const token = getAccessToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'GET',
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    throw new Error(`CSV export failed (${response.status})`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
