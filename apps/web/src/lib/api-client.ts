const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

// Access token is intentionally kept in memory only (never localStorage or sessionStorage).
let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<unknown | null> | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions extends Omit<RequestInit, 'headers'> {
  headers?: Record<string, string>;
  skipAuthRefresh?: boolean;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) {
      return body.message.join('. ');
    }
    if (typeof body.message === 'string' && body.message.length > 0) {
      return body.message;
    }
  } catch {
    // Fall back to status text
  }
  return response.statusText || `Request failed (${response.status})`;
}

/**
 * Single-flight refresh lock shared by both AuthProvider session restore and
 * the 401 retry interceptor. Prevents concurrent POST /auth/refresh calls from
 * triggering backend refresh-token reuse detection and revoking active sessions.
 */
export async function performSharedTokenRefresh<T = { accessToken?: string }>(): Promise<T | null> {
  if (refreshInFlight) {
    return (await refreshInFlight) as T | null;
  }

  refreshInFlight = (async (): Promise<unknown | null> => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        setAccessToken(null);
        return null;
      }

      const data = (await response.json()) as { accessToken?: string };
      if (data.accessToken) {
        setAccessToken(data.accessToken);
        return data;
      }
      setAccessToken(null);
      return null;
    } catch {
      setAccessToken(null);
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return (await refreshInFlight) as T | null;
}

async function attemptTokenRefresh(): Promise<boolean> {
  const data = await performSharedTokenRefresh<{ accessToken?: string }>();
  return Boolean(data?.accessToken);
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { skipAuthRefresh = false, headers = {}, ...rest } = options;

  const execute = async (): Promise<Response> => {
    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...headers,
    };

    if (inMemoryAccessToken) {
      requestHeaders.Authorization = `Bearer ${inMemoryAccessToken}`;
    }

    return fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      credentials: 'include',
      headers: requestHeaders,
    });
  };

  let response = await execute();

  if (response.status === 401 && !skipAuthRefresh) {
    const refreshed = await attemptTokenRefresh();
    if (refreshed) {
      response = await execute();
    }
  }

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}
