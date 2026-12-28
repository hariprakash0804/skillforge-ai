import type {
  AuthTokenResponse,
  AuthUser,
  OrganizationAuthResponse,
  OrganizationLoginResponse,
} from '@skillforge/shared-types';
import { apiRequest, performSharedTokenRefresh, setAccessToken } from '@/lib/api-client';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface OrganizationRegisterPayload {
  organizationName: string;
  name: string;
  email: string;
  password: string;
  acceptTerms: boolean;
}

export async function registerRequest(payload: RegisterPayload): Promise<AuthTokenResponse> {
  const data = await apiRequest<AuthTokenResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuthRefresh: true,
  });
  setAccessToken(data.accessToken);
  return data;
}

export async function loginRequest(payload: LoginPayload): Promise<AuthTokenResponse> {
  const data = await apiRequest<AuthTokenResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuthRefresh: true,
  });
  setAccessToken(data.accessToken);
  return data;
}

export async function registerOrganizationRequest(
  payload: OrganizationRegisterPayload,
): Promise<OrganizationAuthResponse> {
  const data = await apiRequest<OrganizationAuthResponse>('/auth/organization/register', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuthRefresh: true,
  });
  setAccessToken(data.accessToken);
  return data;
}

export async function loginOrganizationRequest(
  payload: LoginPayload,
): Promise<OrganizationLoginResponse> {
  const data = await apiRequest<OrganizationLoginResponse>('/auth/organization/login', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuthRefresh: true,
  });
  setAccessToken(data.accessToken);
  return data;
}

export async function refreshSessionRequest(): Promise<AuthTokenResponse> {
  const data = await performSharedTokenRefresh<AuthTokenResponse>();
  if (!data?.accessToken) {
    throw new Error('Unable to refresh session');
  }
  return data;
}

export async function getMeRequest(): Promise<AuthUser> {
  return apiRequest<AuthUser>('/auth/me', { method: 'GET' });
}

export async function logoutRequest(): Promise<void> {
  try {
    await apiRequest<{ message: string }>('/auth/logout', {
      method: 'POST',
      skipAuthRefresh: true,
    });
  } finally {
    setAccessToken(null);
  }
}

export async function logoutAllRequest(): Promise<void> {
  try {
    await apiRequest<{ message: string }>('/auth/logout-all', {
      method: 'POST',
    });
  } finally {
    setAccessToken(null);
  }
}

export async function forgotPasswordRequest(email: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
    skipAuthRefresh: true,
  });
}

export async function resetPasswordRequest(
  token: string,
  newPassword: string,
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
    skipAuthRefresh: true,
  });
}

export async function verifyEmailRequest(token: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
    skipAuthRefresh: true,
  });
}

export async function resendVerificationRequest(email: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/resend-verification', {
    method: 'POST',
    body: JSON.stringify({ email }),
    skipAuthRefresh: true,
  });
}
