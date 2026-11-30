import type { ApiEnvelope, ApiErrorDetail, LoginResponse } from '@/types/api';
import { logDiagnostic } from '@/utils/errorLogger';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

const ACCESS_TOKEN_KEY = 'cazka_access_token';
const REFRESH_TOKEN_KEY = 'cazka_refresh_token';

export class ApiClientError extends Error {
  status: number;
  code: string;
  requestId?: string;
  errors?: ApiErrorDetail[];

  constructor(
    message: string,
    status: number,
    code = 'ERR_UNKNOWN',
    requestId?: string,
    errors?: ApiErrorDetail[]
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.errors = errors;
  }
}

let inMemoryAccessToken: string | null = null;
let inMemoryRefreshToken: string | null = null;
let inflightRefresh: Promise<boolean> | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function getGatewayBaseUrl(): string {
  return BASE_URL;
}

export function setAuthFailureHandler(handler: (() => void) | null): void {
  onUnauthorizedCallback = handler;
}

export function getStoredAccessToken(): string | null {
  if (inMemoryAccessToken) {
    return inMemoryAccessToken;
  }
  try {
    const token = sessionStorage.getItem(ACCESS_TOKEN_KEY);
    inMemoryAccessToken = token;
    return token;
  } catch {
    return null;
  }
}

export function getStoredRefreshToken(): string | null {
  if (inMemoryRefreshToken) {
    return inMemoryRefreshToken;
  }
  try {
    const token = sessionStorage.getItem(REFRESH_TOKEN_KEY);
    inMemoryRefreshToken = token;
    return token;
  } catch {
    return null;
  }
}

export function setAuthTokens(accessToken: string, refreshToken?: string | null): void {
  inMemoryAccessToken = accessToken;
  if (refreshToken !== undefined) {
    inMemoryRefreshToken = refreshToken;
  }
  try {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken) {
      sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  } catch {
    // Fallback to in-memory only when storage is unavailable
  }
}

export function clearAuthTokens(): void {
  inMemoryAccessToken = null;
  inMemoryRefreshToken = null;
  try {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Ignore storage clear errors
  }
}

function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

async function performTokenRefresh(): Promise<boolean> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = (async () => {
    const refreshToken = getStoredRefreshToken();
    if (!refreshToken) {
      return false;
    }

    try {
      const response = await fetch(`${BASE_URL}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Request-Id': generateRequestId(),
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        logDiagnostic({
          level: 'warn',
          category: 'auth',
          code: `HTTP_${response.status}`,
          status: response.status,
          method: 'POST',
          path: '/api/v1/auth/refresh',
          requestId: response.headers.get('X-Request-Id') ?? undefined,
          message: 'Session refresh rejected',
        });
        clearAuthTokens();
        return false;
      }

      const payload = (await response.json()) as ApiEnvelope<LoginResponse>;
      if (payload?.data?.accessToken) {
        setAuthTokens(payload.data.accessToken, payload.data.refreshToken ?? refreshToken);
        return true;
      }
      clearAuthTokens();
      return false;
    } catch (err) {
      logDiagnostic({
        level: 'error',
        category: 'network',
        code: 'ERR_REFRESH_NETWORK',
        method: 'POST',
        path: '/api/v1/auth/refresh',
        message: err instanceof Error ? err.message : 'Network error during session refresh',
      });
      clearAuthTokens();
      return false;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  skipAuth?: boolean;
  signal?: AbortSignal;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const origin = BASE_URL || window.location.origin;
  const url = new URL(`${origin}${normalizedPath}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return BASE_URL ? url.toString() : `${url.pathname}${url.search}`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
  isRetry = false,
  requestId = generateRequestId()
): Promise<{ data: T; meta?: ApiEnvelope<T>['meta']; requestId?: string; message?: string }> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    'X-Request-Id': requestId,
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (!options.skipAuth) {
    const token = getStoredAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (err) {
    const reqId = headers['X-Request-Id'];
    logDiagnostic({
      level: 'error',
      category: 'network',
      code: 'ERR_NETWORK',
      method,
      path,
      requestId: reqId,
      message: err instanceof Error ? err.message : 'Network request failed',
    });
    throw new ApiClientError('Network request failed', 0, 'ERR_NETWORK', reqId);
  }

  const responseRequestId = response.headers.get('X-Request-Id') ?? headers['X-Request-Id'];

  if (response.status === 401 && !options.skipAuth && !isRetry) {
    const refreshed = await performTokenRefresh();
    if (refreshed) {
      return apiRequest<T>(path, options, true, requestId);
    }
    clearAuthTokens();
    onUnauthorizedCallback?.();
  }

  const text = await response.text();
  let parsed: ApiEnvelope<T> | null = null;
  if (text) {
    try {
      parsed = JSON.parse(text) as ApiEnvelope<T>;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const code = parsed?.code ?? `HTTP_${response.status}`;
    const message = parsed?.message ?? `Request failed (${response.status})`;
    logDiagnostic({
      level: response.status >= 500 ? 'error' : 'warn',
      category: response.status === 401 || response.status === 403 ? 'auth' : 'api',
      code,
      status: response.status,
      method,
      path,
      requestId: responseRequestId,
      message,
    });
    throw new ApiClientError(message, response.status, code, responseRequestId, parsed?.errors);
  }

  if (parsed && 'data' in parsed) {
    return {
      data: parsed.data,
      meta: parsed.meta,
      requestId: responseRequestId,
      message: parsed.message,
    };
  }

  return {
    data: parsed as unknown as T,
    requestId: responseRequestId,
  };
}

export async function apiDownloadCsv(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>
): Promise<{ blob: Blob; filename: string | null; requestId?: string }> {
  const headers: Record<string, string> = {
    'X-Request-Id': generateRequestId(),
  };
  const token = getStoredAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method: 'GET',
      headers,
    });
  } catch (err) {
    const reqId = headers['X-Request-Id'];
    logDiagnostic({
      level: 'error',
      category: 'network',
      code: 'ERR_EXPORT_NETWORK',
      method: 'GET',
      path,
      requestId: reqId,
      message: err instanceof Error ? err.message : 'Network error during CSV export',
    });
    throw new ApiClientError('Network error during CSV export', 0, 'ERR_EXPORT_NETWORK', reqId);
  }

  if (!response.ok) {
    let code = `HTTP_${response.status}`;
    let message = `CSV export failed (${response.status})`;
    try {
      const parsed = (await response.json()) as ApiEnvelope<unknown>;
      if (parsed?.code) code = parsed.code;
      if (parsed?.message) message = parsed.message;
    } catch {
      // Ignore parse errors
    }
    const reqId = response.headers.get('X-Request-Id') ?? headers['X-Request-Id'];
    logDiagnostic({
      level: response.status >= 500 ? 'error' : 'warn',
      category: 'api',
      code,
      status: response.status,
      method: 'GET',
      path,
      requestId: reqId,
      message,
    });
    throw new ApiClientError(message, response.status, code, reqId);
  }

  const responseRequestId = response.headers.get('X-Request-Id') ?? headers['X-Request-Id'];
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";\n]+)"?/i);
  const filename = match?.[1] ? decodeURIComponent(match[1]) : null;
  const blob = await response.blob();
  return { blob, filename, requestId: responseRequestId };
}
