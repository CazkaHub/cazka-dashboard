const JAKARTA_TZ = 'Asia/Jakarta';

export function formatRupiah(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '-';
  }
  const intVal = Math.trunc(value);
  return `Rp ${intVal.toLocaleString('id-ID')}`;
}

export function formatRupiahNumberCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--';
  }
  const intVal = Math.trunc(value);
  const abs = Math.abs(intVal);
  if (abs >= 1_000_000_000) {
    return `${(intVal / 1_000_000_000).toFixed(1)}B`;
  }
  if (abs >= 1_000_000) {
    return `${(intVal / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 10_000) {
    return `${(intVal / 1_000).toFixed(1)}K`;
  }
  return intVal.toLocaleString('id-ID');
}

export function formatWibDateTime(iso: string | null | undefined): string {
  if (!iso) {
    return '-';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: JAKARTA_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatHeaderClockWib(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: JAKARTA_TZ,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('weekday')}, ${get('day')}-${get('month')}-${get('year')}  ${get('hour')}:${get('minute')}:${get('second')} ${get('dayPeriod')}`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) {
    return '-';
  }
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}h ${m}m ${s}s`;
  }
  if (m > 0) {
    return `${m}m ${s}s`;
  }
  return `${s}s`;
}

export function formatShortId(
  id: string | null | undefined,
  startChars = 6,
  endChars = 4
): string {
  if (!id) {
    return '-';
  }
  const trimmed = id.trim();
  if (trimmed.length <= startChars + endChars + 1) {
    return trimmed;
  }
  return `${trimmed.slice(0, startChars)}…${trimmed.slice(-endChars)}`;
}

export function maskUidHash(hash: string | null | undefined): string {
  if (!hash) {
    return '-';
  }
  if (hash.includes('*')) {
    return hash;
  }
  if (hash.length <= 10) {
    return `${hash.slice(0, 3)}***${hash.slice(-2)}`;
  }
  return `${hash.slice(0, 6)}••••••${hash.slice(-4)}`;
}

export function getTomorrowWibDateString(now: Date = new Date()): string {
  const wibTodayParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = Number(wibTodayParts.find((p) => p.type === 'year')?.value ?? '2026');
  const month = Number(wibTodayParts.find((p) => p.type === 'month')?.value ?? '1');
  const day = Number(wibTodayParts.find((p) => p.type === 'day')?.value ?? '1');

  const utcDate = new Date(Date.UTC(year, month - 1, day + 1));
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | undefined | null): boolean {
  return Boolean(value && UUID_REGEX.test(value.trim()));
}

export function isTimestampStale(
  iso: string | null | undefined,
  thresholdMs = 5 * 60 * 1000
): boolean {
  if (!iso) {
    return false;
  }
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) {
    return false;
  }
  return Date.now() - ts > thresholdMs;
}
