import type { APIRequestContext, APIResponse } from '@playwright/test';
import { getE2eUrls } from './env';

export interface AuthSession {
  accessToken: string;
  userId: string;
  email: string;
  role: string;
  organizationId?: string;
}

export class E2eApiClient {
  private readonly apiUrl: string;

  constructor(private readonly request: APIRequestContext, apiUrl?: string) {
    this.apiUrl = (apiUrl ?? getE2eUrls().apiUrl).replace(/\/+$/, '');
  }

  get baseUrl(): string {
    return this.apiUrl;
  }

  private headers(accessToken?: string, extra?: Record<string, string>): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...extra,
    };
  }

  async get(path: string, accessToken?: string, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.get(`${this.apiUrl}${path}`, {
      headers: this.headers(accessToken, extraHeaders),
    });
  }

  async post(
    path: string,
    data?: unknown,
    accessToken?: string,
    extraHeaders?: Record<string, string>,
  ): Promise<APIResponse> {
    return this.request.post(`${this.apiUrl}${path}`, {
      headers: this.headers(accessToken, extraHeaders),
      data,
    });
  }

  async patch(
    path: string,
    data?: unknown,
    accessToken?: string,
    extraHeaders?: Record<string, string>,
  ): Promise<APIResponse> {
    return this.request.patch(`${this.apiUrl}${path}`, {
      headers: this.headers(accessToken, extraHeaders),
      data,
    });
  }

  async put(
    path: string,
    data?: unknown,
    accessToken?: string,
    extraHeaders?: Record<string, string>,
  ): Promise<APIResponse> {
    return this.request.put(`${this.apiUrl}${path}`, {
      headers: this.headers(accessToken, extraHeaders),
      data,
    });
  }

  async delete(path: string, accessToken?: string, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.delete(`${this.apiUrl}${path}`, {
      headers: this.headers(accessToken, extraHeaders),
    });
  }

  async registerCandidate(input: { name: string; email: string; password: string }): Promise<AuthSession> {
    const res = await this.post('/auth/register', input);
    if (!res.ok()) {
      throw new Error(`Candidate registration failed with HTTP ${res.status()}`);
    }
    const body = (await res.json()) as {
      accessToken: string;
      user: { id: string; email: string; role: string };
    };
    return {
      accessToken: body.accessToken,
      userId: body.user.id,
      email: body.user.email,
      role: body.user.role,
    };
  }

  async registerOrganization(input: {
    organizationName: string;
    name: string;
    email: string;
    password: string;
    acceptTerms: true;
  }): Promise<AuthSession> {
    const res = await this.post('/auth/organization/register', input);
    if (!res.ok()) {
      throw new Error(`Organization registration failed with HTTP ${res.status()}`);
    }
    const body = (await res.json()) as {
      accessToken: string;
      user: { id: string; email: string; role: string };
      organization: { id: string };
    };
    return {
      accessToken: body.accessToken,
      userId: body.user.id,
      email: body.user.email,
      role: body.user.role,
      organizationId: body.organization.id,
    };
  }

  async login(email: string, password: string): Promise<AuthSession> {
    const res = await this.post('/auth/login', { email, password });
    if (!res.ok()) {
      throw new Error(`Login failed with HTTP ${res.status()}`);
    }
    const body = (await res.json()) as {
      accessToken: string;
      user: { id: string; email: string; role: string };
    };
    return {
      accessToken: body.accessToken,
      userId: body.user.id,
      email: body.user.email,
      role: body.user.role,
    };
  }
}
