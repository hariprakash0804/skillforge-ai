import type { AuthTokenResponse, AuthUser } from '@skillforge/shared-types';
import { apiRequest, setAccessToken } from '@/lib/api-client';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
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

export async function refreshSessionRequest(): Promise<AuthTokenResponse> {
  const data = await apiRequest<AuthTokenResponse>('/auth/refresh', {
    method: 'POST',
    skipAuthRefresh: true,
  });
  setAccessToken(data.accessToken);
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
