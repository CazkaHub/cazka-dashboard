import { apiDownloadCsv, apiRequest } from './apiClient';
import type {
  AuthUser,
  CardRecord,
  Locker,
  LoginResponse,
  PageMeta,
  PeriodSummary,
  PowerCurveResponse,
  ProvisionLockerResponse,
  RealtimeLockerState,
  RealtimeOverview,
  RegistryAuditLog,
  ReplaceDeviceResponse,
  SessionDetail,
  SessionSummary,
  Station,
  Tariff,
  TrendsResponse,
  UtilizationResponse,
} from '@/types/api';

// Auth & User Management (API-AUTH-01..10)
export const authApi = {
  login: (username: string, password: string) =>
    apiRequest<LoginResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: { username, password },
      skipAuth: true,
    }),
  logout: (refreshToken: string | null) =>
    apiRequest<unknown>('/api/v1/auth/logout', {
      method: 'POST',
      body: refreshToken ? { refreshToken } : {},
    }),
  me: () => apiRequest<AuthUser>('/api/v1/auth/me'),
  updateMyProfile: (payload: { username?: string; fullName?: string }) =>
    apiRequest<AuthUser>('/api/v1/auth/me', {
      method: 'PATCH',
      body: payload,
    }),
  changeMyPassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiRequest<{ updated: boolean }>('/api/v1/auth/me/password', {
      method: 'PATCH',
      body: payload,
    }),
  listUsers: () => apiRequest<AuthUser[]>('/api/v1/auth/users'),
  createUser: (payload: {
    username: string;
    fullName?: string;
    password: string;
    role: 'OWNER' | 'OPERATOR';
  }) =>
    apiRequest<AuthUser>('/api/v1/auth/users', {
      method: 'POST',
      body: payload,
    }),
  updateUser: (
    userId: string,
    payload: { role?: 'OWNER' | 'OPERATOR'; isActive?: boolean; fullName?: string }
  ) =>
    apiRequest<AuthUser>(`/api/v1/auth/users/${userId}`, {
      method: 'PATCH',
      body: payload,
    }),
  deleteUser: (userId: string) =>
    apiRequest<{ deletedUserId: string }>(`/api/v1/auth/users/${userId}`, {
      method: 'DELETE',
    }),
};

// Device Registry (API-REG-01..09)
export const registryApi = {
  listStations: (params?: { status?: string; page?: number; limit?: number }) =>
    apiRequest<Station[]>('/api/v1/stations', { query: params }),
  createStation: (payload: { name: string; address: string; timezone: string }) =>
    apiRequest<Station>('/api/v1/stations', { method: 'POST', body: payload }),
  updateStation: (
    stationId: string,
    payload: { name?: string; address?: string; status?: 'ACTIVE' | 'INACTIVE' }
  ) =>
    apiRequest<Station>(`/api/v1/stations/${stationId}`, {
      method: 'PATCH',
      body: payload,
    }),
  listStationLockers: (stationId: string) =>
    apiRequest<Locker[]>(`/api/v1/stations/${stationId}/lockers`),
  provisionLocker: (stationId: string, label: string) =>
    apiRequest<ProvisionLockerResponse>(`/api/v1/stations/${stationId}/lockers`, {
      method: 'POST',
      body: { label },
    }),
  replaceDevice: (lockerId: string, reason: string) =>
    apiRequest<ReplaceDeviceResponse>(`/api/v1/lockers/${lockerId}/replace-device`, {
      method: 'POST',
      body: { reason },
    }),
  revokeDevice: (deviceId: string, reason: string) =>
    apiRequest<unknown>(`/api/v1/devices/${deviceId}/revoke`, {
      method: 'POST',
      body: { reason },
    }),
  updateLockerLabel: (lockerId: string, label: string) =>
    apiRequest<Locker>(`/api/v1/lockers/${lockerId}`, {
      method: 'PATCH',
      body: { label },
    }),
  listAuditLogs: (params?: { page?: number; limit?: number; targetType?: string }) =>
    apiRequest<RegistryAuditLog[]>('/api/v1/registry/audit-logs', { query: params }),
};

// Core Operations (API-CORE-01..02)
export const coreApi = {
  manualUnlock: (
    lockerId: string,
    payload: { reason: string; forceCompleteActiveSession: boolean }
  ) =>
    apiRequest<unknown>(`/api/v1/lockers/${lockerId}/manual-unlock`, {
      method: 'POST',
      body: payload,
    }),
  updateServiceStatus: (
    lockerId: string,
    payload: { status: 'ACTIVE' | 'OUT_OF_SERVICE'; reason?: string }
  ) =>
    apiRequest<{
      lockerId: string;
      status: 'ACTIVE' | 'OUT_OF_SERVICE';
      outOfServiceReason?: string | null;
      mqttCommandSent?: boolean;
      updatedAt?: string;
    }>(`/api/v1/lockers/${lockerId}/service-status`, {
      method: 'PATCH',
      body: payload,
    }),
};

// Billing & Tariffs (API-BIL-01..03)
export const billingApi = {
  getActiveTariff: () => apiRequest<Tariff>('/api/v1/tariffs/active'),
  getTariffHistory: (params?: { page?: number; limit?: number }) =>
    apiRequest<Tariff[]>('/api/v1/tariffs/history', { query: params }),
  createTariff: (payload: {
    name: string;
    baseFeeRp: number;
    energyRateRpPerWh: number;
    rentalRateRpPerMinute: number;
    minBalanceRequiredRp: number;
    plnCostRpPerKwh: number;
    effectiveDate?: string;
  }) => apiRequest<Tariff>('/api/v1/tariffs', { method: 'POST', body: payload }),
};

// Cards (API-CRD-01..02) — NO TOPUP, NO initialBalance input
export const cardApi = {
  listCards: (params?: { status?: string; page?: number; limit?: number }) =>
    apiRequest<CardRecord[]>('/api/v1/cards', { query: params }),
  registerCard: (uidHash: string) =>
    apiRequest<CardRecord>('/api/v1/cards', {
      method: 'POST',
      body: { uidHash },
    }),
};

// Sessions (API-SES-01..04)
export const sessionApi = {
  listSessions: (params?: {
    startDate?: string;
    endDate?: string;
    stationId?: string;
    cardId?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) => apiRequest<SessionSummary[]>('/api/v1/sessions', { query: params }),
  exportSessionsCsv: (params?: {
    startDate?: string;
    endDate?: string;
    stationId?: string;
    cardId?: string;
    status?: string;
  }) => apiDownloadCsv('/api/v1/sessions/export-csv', params),
  getSessionDetail: (sessionId: string) =>
    apiRequest<SessionDetail>(`/api/v1/sessions/${sessionId}`),
  getStationRealtimeStates: (stationId: string) =>
    apiRequest<RealtimeLockerState[]>(`/api/v1/stations/${stationId}/realtime-states`),
};

// Telemetry (API-TEL-01) — NO threshold fields
export const telemetryApi = {
  getPowerCurve: (sessionId: string) =>
    apiRequest<PowerCurveResponse>(`/api/v1/telemetry/sessions/${sessionId}/power-curve`),
};

// Analytics (API-ANL-01..04)
export const analyticsApi = {
  getRealtimeOverview: (stationId?: string) =>
    apiRequest<RealtimeOverview>('/api/v1/analytics/realtime-overview', {
      query: { stationId: stationId || 'all' },
    }),
  getPeriodSummary: (params: {
    periodType: 'DAILY' | 'WEEKLY' | 'MONTHLY';
    startDate: string;
    stationId?: string;
  }) =>
    apiRequest<PeriodSummary>('/api/v1/analytics/period-summary', {
      query: {
        stationId: params.stationId || 'all',
        periodType: params.periodType,
        startDate: params.startDate,
      },
    }),
  getTrends: (params: {
    startDate: string;
    endDate: string;
    stationId?: string;
  }) =>
    apiRequest<TrendsResponse>('/api/v1/analytics/trends', {
      query: {
        stationId: params.stationId || 'all',
        startDate: params.startDate,
        endDate: params.endDate,
      },
    }),
  getUtilization: (params: { date: string; stationId?: string }) =>
    apiRequest<UtilizationResponse>('/api/v1/analytics/utilization', {
      query: {
        stationId: params.stationId || 'all',
        date: params.date,
      },
    }),
};

export function extractArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    for (const key of ['items', 'content', 'records', 'stations', 'lockers', 'sessions', 'cards', 'tariffs', 'logs']) {
      if (Array.isArray(obj[key])) {
        return obj[key] as T[];
      }
    }
  }
  return [];
}

export function normalizeMeta(meta: PageMeta | undefined, totalFallback: number, page = 1, limit = 20): PageMeta {
  if (meta) {
    return meta;
  }
  const totalPages = Math.max(1, Math.ceil(totalFallback / Math.max(1, limit)));
  return {
    page,
    limit,
    totalItems: totalFallback,
    totalPages,
  };
}
