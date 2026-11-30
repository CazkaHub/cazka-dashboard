import { ApiClientError } from '@/services/apiClient';

/**
 * Patterns indicating internal infrastructure, vendor, or stack details that
 * must never be surfaced directly in end-user UI messages.
 */
const INTERNAL_LEAK_PATTERN =
  /(aws|iot\s*core|postgres|postgresql|jdbc|hibernate|sql|spring|tomcat|netty|gateway|downstream|microservice|core\s*service|device\s*registry|stack|exception|localhost|127\.0\.0\.1|https?:\/\/|\b5\d{2}\b|socket|econnrefused|fetch\s*failed)/i;

/**
 * Approved safe user-facing messages mapped by CAZKA API error code.
 */
const SAFE_CODE_MESSAGES: Record<string, string> = {
  ERR_INVALID_CREDENTIALS: 'Invalid username or password.',
  ERR_ACCOUNT_INACTIVE: 'Your account is inactive. Please contact an administrator.',
  ERR_ACCOUNT_LOCKED: 'Your account is temporarily locked. Please try again later.',
  ERR_UNAUTHORIZED: 'Your session has expired. Please sign in again.',
  ERR_FORBIDDEN: 'You do not have permission to perform this action.',
  ERR_VALIDATION_FAILED: 'Please check your input and try again.',
  ERR_INVALID_QUERY_PARAM: 'Invalid filter parameters. Please adjust your filters.',
  ERR_STATION_NOT_FOUND: 'The requested station was not found.',
  ERR_STATION_HAS_ACTIVE_SESSIONS:
    'This station cannot be deactivated while charging sessions are still active.',
  ERR_LOCKER_NOT_FOUND: 'The requested locker was not found.',
  ERR_DUPLICATE_LOCKER_LABEL: 'A locker with this label already exists in this station.',
  ERR_DEVICE_NOT_FOUND: 'The requested device was not found.',
  ERR_DEVICE_ALREADY_REVOKED: 'This device has already been revoked.',
  ERR_LOCKER_HAS_ACTIVE_SESSION:
    'This action cannot be completed while an active charging session is in progress.',
  ERR_EXPORT_RANGE_TOO_LARGE: 'Export date range exceeds the maximum allowed 365 days.',
  ERR_TELEMETRY_NOT_FOUND: 'No telemetry data recorded for this session.',
  ERR_PROVISIONING_FAILED: 'Unable to provision the locker right now. Please try again later.',
  ERR_AWS_IOT_PROVISIONING_FAILED:
    'Unable to provision the locker right now. Please try again later.',
  ERR_BAD_GATEWAY: 'Unable to process your request right now. Please try again.',
  ERR_SERVICE_UNAVAILABLE: 'Unable to process your request right now. Please try again.',
  ERR_INTERNAL: 'Unable to process your request right now. Please try again.',
};

export function getSafeUserErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again later.'
): string {
  if (err instanceof ApiClientError) {
    if (err.code && SAFE_CODE_MESSAGES[err.code]) {
      return SAFE_CODE_MESSAGES[err.code];
    }

    if (err.status === 401) {
      return SAFE_CODE_MESSAGES.ERR_UNAUTHORIZED;
    }
    if (err.status === 403) {
      return SAFE_CODE_MESSAGES.ERR_FORBIDDEN;
    }
    if (err.status === 404) {
      return 'The requested data was not found.';
    }
    if (err.status === 409) {
      return 'This action conflicts with the current state. Refresh and try again.';
    }
    if (err.status >= 500) {
      return 'Unable to process your request right now. Please try again.';
    }

    // For safe 4xx messages without internal leaks, allow concise message
    const raw = (err.message || '').trim();
    if (raw && raw.length <= 160 && !INTERNAL_LEAK_PATTERN.test(raw)) {
      return raw;
    }
    return fallback;
  }

  // Never expose raw JS/network error messages (e.g. TypeError: Failed to fetch)
  return fallback;
}

export interface SafeErrorState {
  message: string;
  requestId?: string;
}

export function getSafeRequestId(err: unknown): string | undefined {
  if (err instanceof ApiClientError) {
    return err.requestId;
  }
  return undefined;
}

export function getSafeErrorState(
  err: unknown,
  fallback = 'Something went wrong. Please try again later.'
): SafeErrorState {
  return {
    message: getSafeUserErrorMessage(err, fallback),
    requestId: getSafeRequestId(err),
  };
}
