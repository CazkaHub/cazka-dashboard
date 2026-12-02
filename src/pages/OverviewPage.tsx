import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Gauge,
  XCircle,
  Zap,
} from 'lucide-react';
import { AreaLineChart } from '@/components/ui/AreaLineChart';
import {
  PageToolbar,
  TOOLBAR_SELECT_CLASS,
  ToolbarRefreshButton,
} from '@/components/ui/PageToolbar';
import { PeakHeatmap } from '@/components/ui/PeakHeatmap';
import {
  ErrorBanner,
  LoadingBlock,
  StaleTimestampBadge,
} from '@/components/ui/StateFeedback';
import { analyticsApi, extractArray, registryApi, sessionApi } from '@/services/cazkaApi';
import type {
  Locker,
  PeriodSummary,
  RealtimeLockerState,
  RealtimeOverview,
  Station,
  TrendsResponse,
  UtilizationResponse,
} from '@/types/api';
import { formatRupiah, formatRupiahNumberCompact } from '@/utils/format';
import { getSafeErrorState, type SafeErrorState } from '@/utils/safeError';

type TrendPeriod = 'WEEKLY' | 'MONTHLY' | 'YEARLY';
type TrendMetric = 'revenue' | 'energy';

export const OverviewPage: React.FC = () => {
  const [stations, setStations] = useState<Station[]>([]);
  const [stationId, setStationId] = useState<string>('all');
  const [trendPeriod, setTrendPeriod] = useState<TrendPeriod>('MONTHLY');
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('revenue');
  const [heatmapPeriod, setHeatmapPeriod] = useState<TrendPeriod>('WEEKLY');

  const [overview, setOverview] = useState<RealtimeOverview | null>(null);
  const [periodSummary, setPeriodSummary] = useState<PeriodSummary | null>(null);
  const [trends, setTrends] = useState<TrendsResponse | null>(null);
  const [heatmapTrends, setHeatmapTrends] = useState<TrendsResponse | null>(null);
  const [utilization, setUtilization] = useState<UtilizationResponse | null>(null);
  const [liveLockerCounts, setLiveLockerCounts] = useState<{
    inUse: number;
    available: number;
    oos: number;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<SafeErrorState | null>(null);

  useEffect(() => {
    registryApi
      .listStations({ limit: 100 })
      .then((res) => setStations(extractArray<Station>(res.data)))
      .catch(() => {
        // Station selector gracefully falls back to All Stations
      });
  }, []);

  const fetchAll = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      let firstFailure: SafeErrorState | null = null;
      const scopeParam = stationId || 'all';
      const todayWib = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
      }).format(new Date());
      const daysBack = trendPeriod === 'WEEKLY' ? 6 : trendPeriod === 'YEARLY' ? 364 : 29;
      const startObj = new Date(Date.now() - daysBack * 86_400_000);
      const startDateWib = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
      }).format(startObj);

      const results = await Promise.allSettled([
        analyticsApi.getRealtimeOverview(scopeParam),
        analyticsApi.getPeriodSummary({
          periodType: trendPeriod === 'WEEKLY' ? 'WEEKLY' : 'MONTHLY',
          startDate: startDateWib,
          stationId: scopeParam,
        }),
        analyticsApi.getTrends({
          startDate: startDateWib,
          endDate: todayWib,
          stationId: scopeParam,
        }),
        analyticsApi.getUtilization({
          date: todayWib,
          stationId: scopeParam,
        }),
      ]);

      const [ovRes, psRes, trRes, utRes] = results;

      if (ovRes.status === 'fulfilled') {
        setOverview(ovRes.value.data);
      } else {
        firstFailure = getSafeErrorState(
          ovRes.reason,
          'Unable to load some dashboard metrics right now.'
        );
      }

      if (psRes.status === 'fulfilled') {
        setPeriodSummary(psRes.value.data);
      }

      if (trRes.status === 'fulfilled') {
        setTrends(trRes.value.data);
      } else if (!firstFailure) {
        firstFailure = getSafeErrorState(
          trRes.reason,
          'Unable to load some dashboard metrics right now.'
        );
      }

      if (utRes.status === 'fulfilled') {
        setUtilization(utRes.value.data);
      } else if (!firstFailure) {
        firstFailure = getSafeErrorState(
          utRes.reason,
          'Unable to load some dashboard metrics right now.'
        );
      }

      setLoadError(firstFailure);
      setLoading(false);
      setHasLoadedOnce(true);
      setRefreshing(false);
    },
    [stationId, trendPeriod]
  );

  useEffect(() => {
    void fetchAll(false);
  }, [fetchAll]);

  useEffect(() => {
    const targetStationIds =
      stationId === 'all' ? stations.map((s) => s.id) : stationId ? [stationId] : [];
    if (targetStationIds.length === 0) return;

    let cancelled = false;
    void (async () => {
      let inUse = 0;
      let available = 0;
      let oos = 0;

      await Promise.all(
        targetStationIds.map(async (stId) => {
          const [lRes, rtRes] = await Promise.allSettled([
            registryApi.listStationLockers(stId),
            sessionApi.getStationRealtimeStates(stId),
          ]);
          const lockerList =
            lRes.status === 'fulfilled' ? extractArray<Locker>(lRes.value.data) : [];
          const rtList =
            rtRes.status === 'fulfilled' ? extractArray<RealtimeLockerState>(rtRes.value.data) : [];
          const rtMap = new Map<string, RealtimeLockerState>();
          for (const rt of rtList) {
            rtMap.set(rt.lockerId, rt);
          }
          for (const lk of lockerList) {
            const lid = lk.lockerId || lk.id || '';
            const adminStatus = lk.administrativeStatus || lk.status || 'ACTIVE';
            if (adminStatus === 'OUT_OF_SERVICE') {
              oos += 1;
            } else if (rtMap.get(lid)?.occupancyStatus === 'OCCUPIED') {
              inUse += 1;
            } else {
              available += 1;
            }
          }
        })
      );

      if (!cancelled) {
        setLiveLockerCounts({ inUse, available, oos });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [stationId, stations]);

  useEffect(() => {
    const scopeParam = stationId || 'all';
    const todayWib = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
    }).format(new Date());
    const daysBack = heatmapPeriod === 'WEEKLY' ? 6 : heatmapPeriod === 'YEARLY' ? 364 : 29;
    const startDateWib = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
    }).format(new Date(Date.now() - daysBack * 86_400_000));

    analyticsApi
      .getTrends({ startDate: startDateWib, endDate: todayWib, stationId: scopeParam })
      .then((res) => setHeatmapTrends(res.data))
      .catch(() => {
        // Fallback to main trends peakHoursDistribution if separate fetch fails
      });
  }, [stationId, heatmapPeriod]);

  const chartData = useMemo(() => {
    const pts = trends?.dailyTrends ?? trends?.points ?? [];
    return pts.map((p) => {
      const shortDate = p.date ? p.date.slice(5) : p.label || '';
      return {
        label: shortDate,
        secondaryLabel: p.date || p.label,
        value: trendMetric === 'energy' ? Number(p.energyKwh) : p.revenueRp,
      };
    });
  }, [trends, trendMetric]);

  const heatmapPoints = useMemo(() => {
    const source = heatmapTrends ?? trends;
    if (source?.peakHoursDistribution && source.peakHoursDistribution.length > 0) {
      return source.peakHoursDistribution.map((h) => ({
        hour: h.hourOfDayWib,
        sessionsCount: h.activeSessionsCount,
      }));
    }
    return utilization?.hourlyDistribution ?? [];
  }, [heatmapTrends, trends, utilization]);

  const revenueValue = overview?.todayRevenueRp ?? periodSummary?.totalRevenueRp ?? null;
  const sessionsDoneValue =
    overview?.todayCompletedSessionsCount ??
    periodSummary?.totalSessions ??
    overview?.activeSessionsCount ??
    null;
  const energyValue = overview?.todayEnergyKwh ?? periodSummary?.totalEnergyKwh ?? null;
  const occupiedCount = liveLockerCounts?.inUse ?? overview?.occupiedLockersCount ?? null;
  const availableCount = liveLockerCounts?.available ?? overview?.availableLockersCount ?? null;
  const oosCount = liveLockerCounts?.oos ?? overview?.outOfServiceLockersCount ?? null;
  const activeLockersValue =
    occupiedCount !== null && availableCount !== null ? occupiedCount + availableCount : null;
  const liveSessionsCount = liveLockerCounts?.inUse ?? overview?.activeSessionsCount ?? 0;

  return (
    <div className="space-y-8">
      {/* Unified Page Toolbar */}
      <PageToolbar
        title="Overview"
        leftExtra={
          <>
            <select
              id="overview-station-filter"
              aria-label="Filter overview by station"
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
              className={TOOLBAR_SELECT_CLASS}
            >
              <option value="all">All Stations</option>
              {stations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
            <StaleTimestampBadge updatedAt={overview?.updatedAt} />
          </>
        }
      >
        <ToolbarRefreshButton
          onClick={() => void fetchAll(true)}
          loading={refreshing}
          ariaLabel="Refresh overview"
        />
      </PageToolbar>

      {/* Consolidated safe notice if any data failed to load */}
      {loadError && (
        <ErrorBanner
          message={loadError.message}
          requestId={loadError.requestId}
          onRetry={() => void fetchAll(true)}
        />
      )}

      {loading && !hasLoadedOnce ? (
        <LoadingBlock label="Loading overview metrics..." />
      ) : (
        <>
          {/* Live Summary (4 Figma KPI Cards) */}
          <section aria-labelledby="live-summary-heading">
            <h2
              id="live-summary-heading"
              className="mb-4 text-[18px] font-semibold tracking-[0.8px] text-[#16202C]"
            >
              Live Summary
            </h2>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {/* Total Revenue */}
              <div className="cazka-card p-4" title={formatRupiah(revenueValue)}>
                <div className="flex items-center gap-3.5">
                  <CircleDollarSign className="h-10 w-10 shrink-0 text-[#FF6B00]" strokeWidth={2.2} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1">
                      <span className="text-[11px] font-semibold italic text-[#08AED6]">Rp</span>
                      <span className="truncate text-[24px] font-bold leading-none text-[#16202C]">
                        {formatRupiahNumberCompact(revenueValue)}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="mt-2.5 text-[12px] font-semibold text-[#747474]">Today&apos;s Revenue</p>
              </div>

              {/* Total Session Done */}
              <div className="cazka-card p-4">
                <div className="flex items-center gap-3.5">
                  <Clock className="h-10 w-10 shrink-0 text-[#FF6B00]" strokeWidth={2.2} />
                  <div className="min-w-0 flex-1">
                    <span className="text-[24px] font-bold leading-none text-[#16202C]">
                      {sessionsDoneValue !== null ? sessionsDoneValue : '--'}
                    </span>
                  </div>
                </div>
                <p className="mt-2.5 text-[12px] font-semibold text-[#747474]">
                  Total Session Done
                </p>
              </div>

              {/* Total Power Consumed */}
              <div className="cazka-card p-4">
                <div className="flex items-center gap-3.5">
                  <Zap className="h-10 w-10 shrink-0 text-[#FF6B00]" strokeWidth={2.2} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[24px] font-bold leading-none text-[#16202C]">
                        {energyValue !== null ? Number(energyValue).toFixed(2) : '--'}
                      </span>
                      <span className="text-[11px] font-semibold italic text-[#08AED6]">kWh</span>
                    </div>
                  </div>
                </div>
                <p className="mt-2.5 text-[12px] font-semibold text-[#747474]">
                  Total Energy Consumed
                </p>
              </div>

              {/* Active Lockers */}
              <div className="cazka-card p-4">
                <div className="flex items-center gap-3.5">
                  <Gauge className="h-10 w-10 shrink-0 text-[#FF6B00]" strokeWidth={2.2} />
                  <div className="min-w-0 flex-1">
                    <span className="text-[24px] font-bold leading-none text-[#16202C]">
                      {activeLockersValue !== null ? activeLockersValue : '--'}
                    </span>
                  </div>
                </div>
                <p className="mt-2.5 text-[12px] font-semibold text-[#747474]">
                  Active Lockers ({liveSessionsCount} live)
                </p>
              </div>
            </div>
          </section>

          {/* Trends Section */}
          <section aria-labelledby="trends-heading">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2
                id="trends-heading"
                className="text-[18px] font-semibold tracking-[0.8px] text-[#16202C]"
              >
                Trends
              </h2>

              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex overflow-hidden rounded-[10px] border border-[#747474]">
                  {(['WEEKLY', 'MONTHLY', 'YEARLY'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setTrendPeriod(p)}
                      className={[
                        'px-3.5 py-1 text-[13px] font-semibold transition-colors cursor-pointer',
                        trendPeriod === p
                          ? 'bg-[#747474] text-[#EEEEEE]'
                          : 'bg-[#EEEEEE] text-[#747474] hover:bg-[#16202C]/5',
                      ].join(' ')}
                    >
                      {p.charAt(0) + p.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>

                <select
                  value={trendMetric}
                  onChange={(e) => setTrendMetric(e.target.value as TrendMetric)}
                  aria-label="Trend metric"
                  className="cazka-select rounded-[10px] border border-[#747474] bg-[#EEEEEE] pl-3 pr-9 py-1 text-[13px] font-semibold text-[#16202C] focus:border-[#FF6B00] focus:outline-none"
                >
                  <option value="revenue">Revenue (Rp)</option>
                  <option value="energy">Energy (kWh)</option>
                </select>
              </div>
            </div>

            <AreaLineChart
              data={chartData}
              unit={trendMetric === 'energy' ? 'kWh' : ''}
              formatValue={trendMetric === 'revenue' ? (v) => formatRupiah(v) : undefined}
              emptyMessage="No trend data points returned for this period."
            />
          </section>

          {/* Utilization Section */}
          <section aria-labelledby="utilization-heading" className="space-y-4">
            <h2
              id="utilization-heading"
              className="text-[18px] font-semibold tracking-[0.8px] text-[#16202C]"
            >
              Utilization
            </h2>

            {/* 3 Status Cards (Figma exact, synced live with Registry + Session states) */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div className="cazka-card flex items-center justify-between px-5 py-4">
                <div className="flex items-center gap-3">
                  <XCircle className="h-8 w-8 text-[#FF170F]" strokeWidth={2.2} />
                  <span className="text-[28px] font-bold tabular-nums text-[#FF170F]">
                    {occupiedCount !== null ? occupiedCount : '--'}
                  </span>
                </div>
                <span className="text-[14px] font-semibold text-[#747474]">In Use</span>
              </div>

              <div className="cazka-card flex items-center justify-between px-5 py-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-8 w-8 text-[#00C31D]" strokeWidth={2.2} />
                  <span className="text-[28px] font-bold tabular-nums text-[#00C31D]">
                    {availableCount !== null ? availableCount : '--'}
                  </span>
                </div>
                <span className="text-[14px] font-semibold text-[#747474]">Available</span>
              </div>

              <div className="cazka-card flex items-center justify-between px-5 py-4">
                <div className="flex items-center gap-3">
                  <Ban className="h-8 w-8 text-[#747474]" strokeWidth={2.2} />
                  <span className="text-[28px] font-bold tabular-nums text-[#747474]">
                    {oosCount !== null ? oosCount : '--'}
                  </span>
                </div>
                <span className="text-[14px] font-semibold text-[#747474]">Out Of Service</span>
              </div>
            </div>

            {/* Peak-Hour / Period Heatmap */}
            <PeakHeatmap
              points={heatmapPoints}
              dailyPoints={(heatmapTrends ?? trends)?.dailyTrends ?? []}
              period={heatmapPeriod}
              onPeriodChange={setHeatmapPeriod}
            />
          </section>
        </>
      )}
    </div>
  );
};
