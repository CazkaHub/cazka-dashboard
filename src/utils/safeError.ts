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
  ERR_RATE_LIMIT_EXCEEDED: 'Too many attempts. Please wait a moment and try again.',
  ERR_UNAUTHORIZED: 'Your session has expired. Please sign in again.',
  ERR_TOKEN_EXPIRED: 'Your session has expired. Please sign in again.',
  ERR_REFRESH_TOKEN_EXPIRED: 'Your session has expired. Please sign in again.',
  ERR_FORBIDDEN: 'You do not have permission to perform this action.',
  ERR_FORBIDDEN_ROLE: 'You do not have permission to perform this action.',
  ERR_VALIDATION: 'Please check your input and try again.',
  ERR_VALIDATION_FAILED: 'Please check your input and try again.',
  ERR_INVALID_REQUEST: 'Invalid request parameters. Please check your input.',
  ERR_INVALID_QUERY_PARAM: 'Invalid filter parameters. Please adjust your filters.',
  ERR_INVALID_PAGINATION: 'Invalid pagination parameters.',
  ERR_INVALID_DATE_FORMAT: 'Invalid date format. Please check your selected date.',
  ERR_INVALID_DATE_RANGE: 'Invalid date range. Please check start and end dates.',
  ERR_INVALID_PERIOD_TYPE: 'Invalid period type selected.',
  ERR_NOT_FOUND: 'The requested resource was not found.',
  ERR_USER_NOT_FOUND: 'The requested user account was not found.',
  ERR_USERNAME_TAKEN: 'This username is already taken. Please choose another.',
  ERR_INVALID_USER_OPERATION: 'This user operation is not allowed.',
  ERR_STATION_NOT_FOUND: 'The requested station was not found.',
  ERR_STATION_HAS_ACTIVE_SESSIONS:
    'This station cannot be deactivated while charging sessions are still active.',
  ERR_LOCKER_NOT_FOUND: 'The requested locker was not found.',
  ERR_DUPLICATE_LOCKER_LABEL: 'A locker with this label already exists in this station.',
  ERR_LOCKER_CURRENTLY_OCCUPIED:
    'This locker currently has an active charging session. Complete or force-close it first.',
  ERR_LOCKER_HAS_ACTIVE_SESSION:
    'This action cannot be completed while an active charging session is in progress.',
  ERR_DEVICE_NOT_FOUND: 'The requested device was not found.',
  ERR_DEVICE_ALREADY_REVOKED: 'This device has already been revoked.',
  ERR_DEVICE_REVOKED: 'This device has been revoked and cannot be used.',
  ERR_NO_ACTIVE_DEVICE: 'This locker has no active device bound.',
  ERR_REASON_REQUIRED: 'A valid reason (at least 10 characters) is required.',
  ERR_ACTIVE_TARIFF_NOT_FOUND: 'No active global tariff has been configured yet.',
  ERR_TARIFF_NOT_FOUND: 'The requested tariff configuration was not found.',
  ERR_TARIFF_UNAVAILABLE: 'Active global tariff is currently unavailable.',
  ERR_INVALID_TARIFF_VALUES: 'Tariff values or effective date are invalid. Please check your input.',
  ERR_CARD_NOT_FOUND: 'The requested card was not found.',
  ERR_CARD_ALREADY_EXISTS: 'A card with this UID hash is already registered.',
  ERR_INVALID_UID_HASH: 'Invalid card UID hash format.',
  ERR_SESSION_NOT_FOUND: 'The requested charging session was not found.',
  ERR_SESSION_ALREADY_COMPLETED: 'This charging session has already been completed.',
  ERR_SESSION_CONFLICT: 'A conflicting active charging session already exists.',
  ERR_EXPORT_RANGE_TOO_LARGE: 'Export date range exceeds the maximum allowed 365 days.',
  ERR_TELEMETRY_NOT_FOUND: 'No telemetry data recorded for this session.',
  ERR_PROVISIONING_FAILED: 'Unable to provision the locker right now. Please try again later.',
  ERR_AWS_IOT_PROVISIONING_FAILED:
    'Unable to provision the locker right now. Please try again later.',
  ERR_AWS_IOT_SYNC_FAILED: 'Unable to sync the device change right now. Please try again later.',
  ERR_MQTT_PUBLISH_FAILED: 'Unable to reach the locker device right now. Please try again.',
  ERR_BILLING_CALCULATION_FAILED: 'Unable to process billing right now. Please try again.',
  ERR_CARD_CHARGE_FAILED: 'Unable to process card payment right now. Please try again.',
  ERR_CARD_SERVICE_UNAVAILABLE: 'Unable to process your request right now. Please try again.',
  ERR_REGISTRY_UNAVAILABLE: 'Unable to process your request right now. Please try again.',
  ERR_SESSION_UNAVAILABLE: 'Unable to process your request right now. Please try again.',
  ERR_TELEMETRY_UNAVAILABLE: 'Telemetry data is temporarily unavailable. Please try again.',
  ERR_BAD_GATEWAY: 'Unable to process your request right now. Please try again.',
  ERR_SERVICE_UNAVAILABLE: 'Unable to process your request right now. Please try again.',
  ERR_INTERNAL: 'Unable to process your request right now. Please try again.',
  ERR_INTERNAL_SERVER: 'Unable to process your request right now. Please try again.',
  ERR_INTERNAL_SERVER_ERROR: 'Unable to process your request right now. Please try again.',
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
