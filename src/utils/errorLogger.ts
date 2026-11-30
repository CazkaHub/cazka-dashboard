export type DiagnosticLevel = 'error' | 'warn';
export type DiagnosticCategory = 'network' | 'api' | 'auth' | 'runtime';

export interface DiagnosticLogEntry {
  id: string;
  timestamp: string;
  level: DiagnosticLevel;
  category: DiagnosticCategory;
  code: string;
  message: string;
  status?: number;
  method?: string;
  path?: string;
  requestId?: string;
}

const MAX_ENTRIES = 200;
const memoryBuffer: DiagnosticLogEntry[] = [];

const SENSITIVE_PATTERN =
  /(bearer\s+[a-z0-9._-]+|-----begin[^-]+-----[\s\S]*?-----end[^-]+-----|password["']?\s*[:=]\s*["']?[^"',\s}]+)/gi;

function sanitizeText(input: string): string {
  return input.replace(SENSITIVE_PATTERN, '[REDACTED]').slice(0, 500);
}

export function logDiagnostic(entry: Omit<DiagnosticLogEntry, 'id' | 'timestamp'>): void {
  const safeEntry: DiagnosticLogEntry = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    level: entry.level,
    category: entry.category,
    code: sanitizeText(entry.code),
    message: sanitizeText(entry.message),
    status: entry.status,
    method: entry.method,
    path: entry.path ? entry.path.split('?')[0] : undefined,
    requestId: entry.requestId,
  };

  memoryBuffer.unshift(safeEntry);
  if (memoryBuffer.length > MAX_ENTRIES) {
    memoryBuffer.length = MAX_ENTRIES;
  }

  // Forward sanitized diagnostics to isolated local dev log file (logs/client-diagnostics.log)
  if (import.meta.env.DEV && typeof fetch === 'function') {
    void fetch('/__cazka_dev_log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(safeEntry),
      keepalive: true,
    }).catch(() => {
      // Never block UI on diagnostic sink failure
    });
  }
}

export function getDiagnosticLogs(): readonly DiagnosticLogEntry[] {
  return memoryBuffer;
}
