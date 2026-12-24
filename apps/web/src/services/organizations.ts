import type {
  MembershipStatus,
  OrganizationInvitationSummary,
  OrganizationMemberSummary,
  OrganizationSummary,
  UserRole,
} from '@skillforge/shared-types';
import { apiRequest } from '@/lib/api-client';

export interface CreateOrganizationPayload {
  name: string;
  slug: string;
  description?: string;
  logoUrl?: string;
  website?: string;
}

export interface UpdateOrganizationPayload {
  name?: string;
  slug?: string;
  description?: string;
  logoUrl?: string;
  website?: string;
}

export interface CreateInvitationPayload {
  email: string;
  role: UserRole;
  expiresInDays?: number;
}

export async function listOrganizations(): Promise<OrganizationSummary[]> {
  return apiRequest<OrganizationSummary[]>('/organizations');
}

export async function getOrganization(id: string): Promise<OrganizationSummary> {
  return apiRequest<OrganizationSummary>(`/organizations/${id}`);
}

export async function createOrganization(
  payload: CreateOrganizationPayload,
): Promise<OrganizationSummary> {
  return apiRequest<OrganizationSummary>('/organizations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateOrganization(
  id: string,
  payload: UpdateOrganizationPayload,
): Promise<OrganizationSummary> {
  return apiRequest<OrganizationSummary>(`/organizations/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function archiveOrganization(id: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/organizations/${id}`, {
    method: 'DELETE',
  });
}

export async function listOrganizationMembers(
  organizationId: string,
): Promise<OrganizationMemberSummary[]> {
  return apiRequest<OrganizationMemberSummary[]>(`/organizations/${organizationId}/members`);
}

export async function updateOrganizationMember(
  organizationId: string,
  memberId: string,
  payload: { role?: UserRole; status?: MembershipStatus },
): Promise<OrganizationMemberSummary> {
  return apiRequest<OrganizationMemberSummary>(
    `/organizations/${organizationId}/members/${memberId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
}

export async function removeOrganizationMember(
  organizationId: string,
  memberId: string,
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(
    `/organizations/${organizationId}/members/${memberId}`,
    {
      method: 'DELETE',
    },
  );
}

export async function listOrganizationInvitations(
  organizationId: string,
): Promise<OrganizationInvitationSummary[]> {
  return apiRequest<OrganizationInvitationSummary[]>(
    `/organizations/${organizationId}/invitations`,
  );
}

export async function createOrganizationInvitation(
  organizationId: string,
  payload: CreateInvitationPayload,
): Promise<OrganizationInvitationSummary> {
  return apiRequest<OrganizationInvitationSummary>(
    `/organizations/${organizationId}/invitations`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export async function revokeOrganizationInvitation(
  organizationId: string,
  invitationId: string,
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(
    `/organizations/${organizationId}/invitations/${invitationId}/revoke`,
    {
      method: 'POST',
    },
  );
}

export async function acceptInvitation(token: string): Promise<OrganizationMemberSummary> {
  return apiRequest<OrganizationMemberSummary>('/invitations/accept', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}
