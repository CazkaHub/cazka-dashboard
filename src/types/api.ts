export type UserRole = 'OWNER' | 'OPERATOR';

export interface ApiErrorDetail {
  field?: string;
  message?: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  code: string;
  message: string;
  data: T;
  meta?: PageMeta;
  errors?: ApiErrorDetail[];
  timestamp?: string;
}

export interface PageMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface AuthUser {
  id: string;
  username: string;
  fullName?: string | null;
  role: UserRole;
  isActive?: boolean;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  tokenType?: string;
  expiresInSeconds?: number;
  user?: AuthUser;
}

export interface Station {
  id: string;
  name: string;
  address: string;
  timezone: string;
  status: 'ACTIVE' | 'INACTIVE';
  totalLockers?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ActiveDeviceSummary {
  id?: string;
  deviceId?: string;
  awsThingName: string;
  certificateId?: string;
  awsCertificateId?: string;
  status: 'ACTIVE' | 'REVOKED' | 'REPLACED';
  provisionedAt?: string;
  activatedAt?: string;
}

export interface Locker {
  id?: string;
  lockerId?: string;
  stationId?: string;
  label: string;
  administrativeStatus?: 'ACTIVE' | 'OUT_OF_SERVICE';
  status?: 'ACTIVE' | 'OUT_OF_SERVICE';
  outOfServiceReason?: string | null;
  activeDevice?: ActiveDeviceSummary | null;
  latestDevice?: ActiveDeviceSummary | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface OneTimeCredentialsBundle {
  deviceId?: string;
  iotEndpoint?: string;
  certPem?: string;
  privKey?: string;
  mqttBrokerEndpoint?: string;
  mqttPort?: number;
  rootCaPem?: string;
  deviceCertificatePem?: string;
  privateKeyPem?: string;
}

export interface ProvisionLockerResponse {
  locker: Locker;
  device: ActiveDeviceSummary;
  credentials?: {
    certificatePem?: string;
    privateKeyPem?: string;
    iotEndpoint?: string;
    thingName?: string;
  };
  oneTimeCredentialsBundle?: OneTimeCredentialsBundle;
  oneTimeSecretWarning?: string;
}

export interface ReplaceDeviceResponse {
  lockerId: string;
  revokedDeviceId?: string;
  newDevice: ActiveDeviceSummary;
  oneTimeCredentialsBundle?: OneTimeCredentialsBundle;
}

export interface RegistryAuditLog {
  id: string;
  actorUserId?: string;
  actorId?: string;
  actorUsername?: string;
  actorRole?: string;
  action: string;
  targetType: string;
  targetId: string;
  oldValue?: unknown;
  newValue?: unknown;
  createdAt: string;
}

export interface RealtimeLockerState {
  lockerId: string;
  lockerLabel?: string;
  stationId?: string;
  occupancyStatus: 'AVAILABLE' | 'OCCUPIED';
  doorState: 'OPEN' | 'CLOSED';
  lockState: 'LOCKED' | 'UNLOCKED';
  relayState: 'ON' | 'OFF';
  currentSessionId?: string | null;
  updatedAt: string;
}

export type SessionStatus =
  | 'ACTIVE'
  | 'COMPLETED'
  | 'CANCELLED_TIMEOUT'
  | 'FORCE_CLOSED_ADMIN';

export interface SessionBillingBreakdown {
  baseCostRp?: number | null;
  rentalCostRp?: number | null;
  energyCostRp?: number | null;
  totalCostRp?: number | null;
  estimatedPlnCostRp?: number | null;
}

export interface SessionSummary {
  id?: string;
  sessionId?: string;
  stationId: string;
  stationName?: string;
  lockerId: string;
  lockerLabel?: string;
  cardId?: string;
  maskedCardUidHash?: string | null;
  cardUidHashMasked?: string | null;
  status: SessionStatus;
  startTime: string;
  endTime?: string | null;
  durationSeconds?: number | null;
  totalEnergyWh?: number | null;
  totalCostRp?: number | null;
  billingBreakdown?: SessionBillingBreakdown | null;
}

export interface SessionDetail extends SessionSummary {
  billing?: SessionBillingBreakdown | null;
  baseCostRp?: number | null;
  rentalCostRp?: number | null;
  energyCostRp?: number | null;
  estimatedPlnCostRp?: number | null;
  tariffId?: string | null;
  paymentStatus?: string | null;
}

export interface PowerCurvePoint {
  recordedAt: string;
  voltageV: number | null;
  currentA: number | null;
  powerW: number | null;
  energyWh: number | null;
}

export interface PowerCurveResponse {
  sessionId: string;
  lockerId?: string;
  points: PowerCurvePoint[];
  lastRecordedAt?: string | null;
}

export interface RealtimeOverview {
  stationScope?: string;
  activeSessionsCount: number;
  occupiedLockersCount: number;
  availableLockersCount: number;
  outOfServiceLockersCount: number;
  todayRevenueRp: number;
  todayEnergyKwh: number;
  todayCompletedSessionsCount?: number;
  updatedAt?: string;
}

export interface PeriodSummary {
  period: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  stationId?: string;
  totalRevenueRp: number;
  totalEnergyKwh: number;
  totalSessions: number;
  estimatedPlnCostRp?: number | null;
  grossMarginRp?: number | null;
  grossMarginPercentage?: number | null;
  averageDurationMinutes?: number | null;
  updatedAt?: string;
}

export interface TrendPoint {
  label?: string;
  date?: string;
  revenueRp: number;
  energyKwh: number;
  sessionsCount?: number;
}

export interface PeakHourEntry {
  hourOfDayWib: number;
  activeSessionsCount: number;
  energyConsumedWh?: number;
}

export interface TrendsResponse {
  period?: string;
  stationId?: string;
  points?: TrendPoint[];
  dailyTrends?: TrendPoint[];
  peakHoursDistribution?: PeakHourEntry[];
  updatedAt?: string;
}

export interface HourlyUtilizationPoint {
  hour: number;
  dayOfWeek?: number;
  sessionsCount: number;
  utilizationRate?: number;
}

export interface LockerUtilizationItem {
  lockerId: string;
  lockerLabel?: string;
  stationId?: string;
  sessionsCount: number;
  totalEnergyKwh?: number;
  totalRevenueRp?: number;
  utilizationRate?: number;
}

export interface UtilizationResponse {
  stationId?: string;
  hourlyDistribution?: HourlyUtilizationPoint[];
  lockerUtilization?: LockerUtilizationItem[];
  updatedAt?: string;
}

export interface Tariff {
  id: string;
  name: string;
  baseFeeRp: number;
  energyRateRpPerWh: number;
  rentalRateRpPerMinute: number;
  minBalanceRequiredRp: number;
  plnCostRpPerKwh: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isActive?: boolean;
  status?: 'ACTIVE' | 'INCOMING' | 'EXPIRED';
  createdAt?: string;
}

export interface CardRecord {
  id: string;
  maskedUidHash?: string;
  uidHash?: string;
  balanceRp: number;
  status: 'ACTIVE' | 'BLOCKED';
  lastTapAt?: string | null;
  createdAt?: string;
}
