import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldAlert, X } from 'lucide-react';
import { HighlightText } from '@/components/ui/HighlightText';
import {
  PageToolbar,
  ToolbarRefreshButton,
  ToolbarSearchInput,
} from '@/components/ui/PageToolbar';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { ErrorBanner, LoadingBlock } from '@/components/ui/StateFeedback';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/services/apiClient';
import { authApi, extractArray, normalizeMeta, registryApi } from '@/services/cazkaApi';
import type { AuthUser, PageMeta, RegistryAuditLog } from '@/types/api';
import { formatWibDateTime } from '@/utils/format';
import { getSafeRequestId, getSafeUserErrorMessage } from '@/utils/safeError';

function safeCompact(val: unknown): string {
  if (val === null || val === undefined) return '-';
  if (typeof val === 'string') return val;
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function safePretty(val: unknown): string {
  if (val === null || val === undefined) return '-';
  if (typeof val === 'string') {
    try {
      const parsed: unknown = JSON.parse(val);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return val;
    }
  }
  try {
    return JSON.stringify(val, null, 2);
  } catch {
    return String(val);
  }
}

export const AuditLogsPage: React.FC = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState<RegistryAuditLog[]>([]);
  const [userMap, setUserMap] = useState<Record<string, AuthUser>>({});
  const [meta, setMeta] = useState<PageMeta>({ page: 1, limit: 20, totalItems: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [animSeq, setAnimSeq] = useState(0);
  const [selectedLog, setSelectedLog] = useState<RegistryAuditLog | null>(null);
  const [search, setSearch] = useState('');

  const resolveActor = useCallback(
    (log: RegistryAuditLog) => {
      const rawId = log.actorUserId || log.actorId;
      const mapped = rawId ? userMap[rawId] : undefined;
      const name = log.actorUsername || mapped?.username || (rawId ? rawId.slice(0, 8) : 'System');
      const fullActor = log.actorUsername || mapped?.username || rawId || 'System';
      const role = log.actorRole || mapped?.role;
      return { name, fullActor, role };
    },
    [userMap]
  );

  const visibleLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((log) => {
      const resolved = resolveActor(log);
      const actor = `${resolved.fullActor} ${resolved.role || ''}`;
      const target = `${log.targetType}: ${log.targetId}`;
      return (
        formatWibDateTime(log.createdAt).toLowerCase().includes(q) ||
        actor.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        target.toLowerCase().includes(q) ||
        safeCompact(log.oldValue).toLowerCase().includes(q) ||
        safeCompact(log.newValue).toLowerCase().includes(q)
      );
    });
  }, [logs, resolveActor, search]);
  const [error, setError] = useState<{
    message: string;
    requestId?: string;
    status?: number;
  } | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [auditRes, usersRes] = await Promise.allSettled([
        registryApi.listAuditLogs({ page, limit }),
        authApi.listUsers(),
      ]);

      if (usersRes.status === 'fulfilled') {
        const nextMap: Record<string, AuthUser> = {};
        for (const u of extractArray<AuthUser>(usersRes.value.data)) {
          nextMap[u.id] = u;
        }
        setUserMap(nextMap);
      }

      if (auditRes.status === 'rejected') {
        throw auditRes.reason;
      }

      const list = extractArray<RegistryAuditLog>(auditRes.value.data);
      setLogs(list);
      setMeta(normalizeMeta(auditRes.value.meta, list.length, page, limit));
      setAnimSeq((n) => n + 1);
    } catch (err) {
      setError({
        message: getSafeUserErrorMessage(err, 'Failed to load audit logs.'),
        requestId: getSafeRequestId(err),
        status: err instanceof ApiClientError ? err.status : undefined,
      });
    } finally {
      setLoading(false);
      setHasLoadedOnce(true);
    }
  }, [page, limit]);

  useEffect(() => {
    if (user?.role === 'OWNER') {
      void loadLogs();
    } else {
      setLoading(false);
    }
  }, [user?.role, loadLogs]);

  useEffect(() => {
    if (!selectedLog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedLog(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedLog]);

  if (user?.role !== 'OWNER' || error?.status === 403) {
    return (
      <div className="cazka-card flex flex-col items-center justify-center gap-2 py-14 text-center">
        <ShieldAlert className="h-10 w-10 text-[#FF170F]" />
        <h2 className="text-base font-bold text-[#16202C]">Access Restricted</h2>
        <p className="max-w-md text-xs text-[#747474]">
          You do not have permission to view this page.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageToolbar title="Audit Logs">
        <ToolbarSearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search actor, action, target..."
          ariaLabel="Search audit logs"
        />
        <ToolbarRefreshButton
          onClick={() => void loadLogs()}
          loading={loading && hasLoadedOnce}
          ariaLabel="Refresh audit logs"
        />
      </PageToolbar>

      {error && (
        <ErrorBanner
          message={error.message}
          requestId={error.requestId}
          onRetry={() => void loadLogs()}
        />
      )}

      {loading && !hasLoadedOnce ? (
        <LoadingBlock label="Loading audit logs..." />
      ) : (
        <>
          <div
            className={`cazka-table-wrap pt-1 transition-opacity duration-200 ${
              loading ? 'opacity-60' : 'opacity-100'
            }`}
          >
            <table className="cazka-table">
              <thead>
                <tr>
                  <th>Timestamp (WIB)</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Old Value</th>
                  <th>New Value</th>
                </tr>
              </thead>
              <tbody key={`audit-seq-${animSeq}`} className="cazka-pagination-enter">
                {visibleLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#747474]">
                      {search.trim()
                        ? 'No audit log entries match your search.'
                        : 'No audit log entries recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  visibleLogs.map((log) => {
                    const actor = resolveActor(log);
                    return (
                      <tr
                        key={log.id}
                        onClick={() => setSelectedLog(log)}
                        className="cursor-pointer"
                      >
                        <td className="whitespace-nowrap tabular-nums">
                          <HighlightText text={formatWibDateTime(log.createdAt)} query={search} />
                        </td>
                        <td>
                          <span className="font-semibold text-[#16202C]">
                            <HighlightText text={actor.name} query={search} />
                          </span>
                          {actor.role && (
                            <span className="ml-1.5 text-[10px] font-bold text-[#747474]">
                              (<HighlightText text={actor.role} query={search} />)
                            </span>
                          )}
                        </td>
                        <td className="font-semibold text-[#FF6B00]">
                          <HighlightText text={log.action} query={search} />
                        </td>
                        <td className="font-mono text-[11px]">
                          <HighlightText
                            text={`${log.targetType}: ${log.targetId.slice(0, 8)}`}
                            query={search}
                          />
                          ...
                        </td>
                        <td className="max-w-[200px] truncate font-mono text-[11px] text-[#747474]">
                          <HighlightText text={safeCompact(log.oldValue)} query={search} />
                        </td>
                        <td className="max-w-[200px] truncate font-mono text-[11px] text-[#16202C]">
                          <HighlightText text={safeCompact(log.newValue)} query={search} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={meta.page}
            totalPages={meta.totalPages}
            totalItems={meta.totalItems}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={(val) => {
              setLimit(val);
              setPage(1);
            }}
          />
        </>
      )}

      {/* Audit Log Detail Modal */}
      {selectedLog &&
        createPortal(
          <div
            className="cazka-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-[#16202C]/55 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-detail-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedLog(null);
            }}
          >
            <div className="cazka-modal-enter w-full max-w-2xl overflow-hidden rounded-[16px] bg-white shadow-[0_20px_50px_rgba(22,32,44,0.28)] border border-[#16202C]/10">
              {/* Header */}
              <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-[#16202C]/10">
                <div>
                  <h3 id="audit-detail-title" className="text-[16px] font-bold text-[#16202C]">
                    Audit Log Detail
                  </h3>
                  <p className="mt-0.5 text-xs font-semibold text-[#FF6B00]">
                    {selectedLog.action}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="rounded-lg p-1.5 text-[#747474] transition-colors duration-200 hover:bg-[#16202C]/8 hover:text-[#16202C] cursor-pointer"
                  aria-label="Close detail modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Body */}
              <div className="max-h-[75vh] overflow-y-auto px-6 py-5 space-y-5">
                <dl className="grid grid-cols-[120px_12px_1fr] items-center gap-y-2.5 text-sm">
                  <dt className="font-semibold text-[#747474]">Timestamp</dt>
                  <dd className="font-semibold text-[#747474]">:</dd>
                  <dd className="font-medium tabular-nums text-[#16202C]">
                    {formatWibDateTime(selectedLog.createdAt)} WIB
                  </dd>

                  <dt className="font-semibold text-[#747474]">Actor</dt>
                  <dd className="font-semibold text-[#747474]">:</dd>
                  <dd className="font-semibold text-[#16202C]">
                    {(() => {
                      const actor = resolveActor(selectedLog);
                      return `${actor.fullActor}${actor.role ? ` (${actor.role})` : ''}`;
                    })()}
                  </dd>

                  <dt className="font-semibold text-[#747474]">Target Type</dt>
                  <dd className="font-semibold text-[#747474]">:</dd>
                  <dd className="font-medium text-[#16202C]">{selectedLog.targetType}</dd>

                  <dt className="font-semibold text-[#747474]">Target ID</dt>
                  <dd className="font-semibold text-[#747474]">:</dd>
                  <dd className="break-all font-medium text-[#16202C]">{selectedLog.targetId}</dd>
                </dl>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#747474]">
                      Old Value
                    </p>
                    <pre className="max-h-64 overflow-auto rounded-[10px] border border-[#16202C]/12 bg-[#F4F5F7] p-3.5 text-xs leading-relaxed text-[#334155] whitespace-pre-wrap break-all">
                      {safePretty(selectedLog.oldValue)}
                    </pre>
                  </div>
                  <div>
                    <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#747474]">
                      New Value
                    </p>
                    <pre className="max-h-64 overflow-auto rounded-[10px] border border-[#16202C]/12 bg-[#16202C] p-3.5 text-xs leading-relaxed text-[#EEEEEE] whitespace-pre-wrap break-all">
                      {safePretty(selectedLog.newValue)}
                    </pre>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex justify-end bg-[#F4F5F7] px-6 py-4 border-t border-[#16202C]/12">
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="rounded-[10px] bg-[#16202C] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
