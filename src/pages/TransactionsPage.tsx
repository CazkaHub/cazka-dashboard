import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Filter } from 'lucide-react';
import { HighlightText } from '@/components/ui/HighlightText';
import {
  PageToolbar,
  ToolbarPrimaryButton,
  ToolbarRefreshButton,
  ToolbarSearchInput,
} from '@/components/ui/PageToolbar';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { ErrorBanner, LoadingBlock } from '@/components/ui/StateFeedback';
import { useToast } from '@/context/ToastContext';
import {
  extractArray,
  normalizeMeta,
  registryApi,
  sessionApi,
} from '@/services/cazkaApi';
import type { PageMeta, SessionStatus, SessionSummary, Station } from '@/types/api';
import {
  formatDuration,
  formatRupiah,
  formatShortId,
  formatWibDateTime,
} from '@/utils/format';
import { getSafeErrorState, type SafeErrorState } from '@/utils/safeError';

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'ACTIVE' },
  { value: 'COMPLETED', label: 'COMPLETED' },
  { value: 'CANCELLED_TIMEOUT', label: 'CANCELLED_TIMEOUT' },
  { value: 'FORCE_CLOSED_ADMIN', label: 'FORCE_CLOSED_ADMIN' },
];

export const TransactionsPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [stations, setStations] = useState<Station[]>([]);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [meta, setMeta] = useState<PageMeta>({ page: 1, limit: 20, totalItems: 0, totalPages: 1 });

  const [stationId, setStationId] = useState(searchParams.get('stationId') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [startDate, setStartDate] = useState(searchParams.get('startDate') || '');
  const [endDate, setEndDate] = useState(searchParams.get('endDate') || '');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [page, setPage] = useState(Number(searchParams.get('page') || 1));
  const [limit, setLimit] = useState(Number(searchParams.get('limit') || 20));

  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [animSeq, setAnimSeq] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<SafeErrorState | null>(null);

  useEffect(() => {
    registryApi
      .listStations({ limit: 100 })
      .then((res) => setStations(extractArray<Station>(res.data)))
      .catch(() => {
        // Ignore station dropdown load errors
      });
  }, []);

  const syncUrlParams = useCallback(() => {
    const next = new URLSearchParams();
    if (stationId) next.set('stationId', stationId);
    if (status) next.set('status', status);
    if (startDate) next.set('startDate', startDate);
    if (endDate) next.set('endDate', endDate);
    if (search) next.set('q', search);
    if (page > 1) next.set('page', String(page));
    if (limit !== 20) next.set('limit', String(limit));
    setSearchParams(next, { replace: true });
  }, [stationId, status, startDate, endDate, search, page, limit, setSearchParams]);

  const loadSessions = useCallback(async () => {
    if (startDate && endDate && startDate > endDate) {
      setError({ message: 'Start date cannot be greater than end date.' });
      return;
    }

    syncUrlParams();
    setLoading(true);
    setError(null);
    try {
      const res = await sessionApi.listSessions({
        stationId: stationId || undefined,
        status: (status as SessionStatus) || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page,
        limit,
      });
      const list = extractArray<SessionSummary>(res.data);
      setSessions(list);
      setMeta(normalizeMeta(res.meta, list.length, page, limit));
      setAnimSeq((n) => n + 1);
    } catch (err) {
      setError(getSafeErrorState(err, 'Failed to load transactions.'));
    } finally {
      setLoading(false);
      setHasLoadedOnce(true);
    }
  }, [stationId, status, startDate, endDate, page, limit, syncUrlParams]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const handleExportCsv = async () => {
    if (startDate && endDate && startDate > endDate) {
      setError({ message: 'Start date cannot be greater than end date.' });
      return;
    }
    setExporting(true);
    setError(null);
    try {
      const { blob, filename, requestId } = await sessionApi.exportSessionsCsv({
        stationId: stationId || undefined,
        status: status || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      if (filename) {
        a.download = filename;
      } else {
        a.download = 'cazka-sessions.csv';
      }
      a.click();
      URL.revokeObjectURL(url);
      showToast('success', 'Transactions CSV exported.', requestId);
    } catch (err) {
      setError(getSafeErrorState(err, 'CSV export failed. Please try again.'));
    } finally {
      setExporting(false);
    }
  };

  const getSessionId = (s: SessionSummary) => s.sessionId || s.id || '';

  const visibleSessions = sessions.filter((s) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    const lockerDisplay = s.lockerLabel || (s.lockerId ? s.lockerId.slice(0, 8) : '');
    return (
      getSessionId(s).toLowerCase().includes(q) ||
      (s.lockerId ?? '').toLowerCase().includes(q) ||
      (s.lockerLabel ?? '').toLowerCase().includes(q) ||
      lockerDisplay.toLowerCase().includes(q) ||
      (s.stationName ?? '').toLowerCase().includes(q) ||
      (s.stationId ?? '').toLowerCase().includes(q) ||
      s.status.toLowerCase().includes(q) ||
      formatWibDateTime(s.startTime).toLowerCase().includes(q)
    );
  });

  const renderStatusBadge = (s: SessionStatus) => {
    const colorClass =
      s === 'COMPLETED'
        ? 'text-[#00C31D]'
        : s === 'ACTIVE'
          ? 'text-[#08AED6]'
          : 'text-[#FF170F]';
    return (
      <span className={`font-semibold ${colorClass}`}>
        <HighlightText text={s} query={search} />
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Unified Page Toolbar */}
      <PageToolbar title="All Transactions">
        <ToolbarSearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search ID, locker, status..."
          ariaLabel="Search transactions"
        />

        <ToolbarRefreshButton
          onClick={() => void loadSessions()}
          loading={loading && hasLoadedOnce}
          ariaLabel="Refresh transactions"
        />

        <ToolbarPrimaryButton
          onClick={() => void handleExportCsv()}
          disabled={exporting}
          icon={<Download className="h-3.5 w-3.5" />}
        >
          {exporting ? 'Exporting...' : 'Export CSV'}
        </ToolbarPrimaryButton>
      </PageToolbar>

      {/* Filter Bar */}
      <div className="cazka-card flex flex-wrap items-end gap-3 p-4">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#747474] mr-1 self-center">
          <Filter className="h-4 w-4" />
          <span>Filters</span>
        </div>

        <div>
          <label htmlFor="tx-station" className="block text-[11px] font-bold text-[#747474]">
            Station
          </label>
          <select
            id="tx-station"
            value={stationId}
            onChange={(e) => {
              setStationId(e.target.value);
              setPage(1);
            }}
            className="mt-1 rounded-[8px] border border-[#747474] bg-[#EEEEEE] px-2.5 py-1.5 text-xs font-semibold text-[#16202C]"
          >
            <option value="">All Stations</option>
            {stations.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tx-status" className="block text-[11px] font-bold text-[#747474]">
            Status
          </label>
          <select
            id="tx-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="mt-1 rounded-[8px] border border-[#747474] bg-[#EEEEEE] px-2.5 py-1.5 text-xs font-semibold text-[#16202C]"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tx-start" className="block text-[11px] font-bold text-[#747474]">
            Start Date
          </label>
          <input
            id="tx-start"
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="mt-1 rounded-[8px] border border-[#747474] bg-[#EEEEEE] px-2.5 py-1 text-xs font-semibold text-[#16202C]"
          />
        </div>

        <div>
          <label htmlFor="tx-end" className="block text-[11px] font-bold text-[#747474]">
            End Date
          </label>
          <input
            id="tx-end"
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="mt-1 rounded-[8px] border border-[#747474] bg-[#EEEEEE] px-2.5 py-1 text-xs font-semibold text-[#16202C]"
          />
        </div>
      </div>

      {error && (
        <ErrorBanner
          message={error.message}
          requestId={error.requestId}
          onRetry={() => void loadSessions()}
        />
      )}

      {loading && !hasLoadedOnce ? (
        <LoadingBlock label="Loading transactions..." />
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
                  <th>Id</th>
                  <th>Locker</th>
                  <th>Status</th>
                  <th>Duration</th>
                  <th>Energy</th>
                  <th>Total Cost</th>
                </tr>
              </thead>
              <tbody key={`tx-seq-${animSeq}`} className="cazka-pagination-enter">
                {visibleSessions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#747474]">
                      No transactions match the selected filters.
                    </td>
                  </tr>
                ) : (
                  visibleSessions.map((s) => {
                    const sid = getSessionId(s);
                    const totalCost = s.billingBreakdown?.totalCostRp ?? s.totalCostRp;
                    return (
                      <tr
                        key={sid}
                        onClick={() => {
                          if (sid) navigate(`/transactions/${sid}`);
                        }}
                        className="cursor-pointer"
                      >
                        <td className="whitespace-nowrap">
                          <HighlightText text={formatWibDateTime(s.startTime)} query={search} />
                        </td>
                        <td className="font-mono text-[11px]" title={sid || undefined}>
                          {sid ? (
                            <HighlightText text={formatShortId(sid)} query={search} />
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="font-semibold text-[#FF6B00]">
                          <HighlightText
                            text={s.lockerLabel || (s.lockerId ? s.lockerId.slice(0, 8) : '-')}
                            query={search}
                          />
                        </td>
                        <td>{renderStatusBadge(s.status)}</td>
                        <td>{formatDuration(s.durationSeconds)}</td>
                        <td>
                          {s.totalEnergyWh !== null && s.totalEnergyWh !== undefined
                            ? `${s.totalEnergyWh} Wh`
                            : 'Unavailable'}
                        </td>
                        <td className="font-semibold">
                          {s.status === 'CANCELLED_TIMEOUT' || s.status === 'FORCE_CLOSED_ADMIN'
                            ? 'Unpaid'
                            : formatRupiah(totalCost)}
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
    </div>
  );
};
