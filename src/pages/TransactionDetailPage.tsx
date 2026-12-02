import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { BreadcrumbContextValue } from '@/components/layout/DashboardLayout';
import { AreaLineChart } from '@/components/ui/AreaLineChart';
import { ToolbarRefreshButton } from '@/components/ui/PageToolbar';
import {
  ErrorBanner,
  LoadingBlock,
  ResourceNotFound,
  StaleTimestampBadge,
} from '@/components/ui/StateFeedback';
import { ApiClientError } from '@/services/apiClient';
import { sessionApi, telemetryApi } from '@/services/cazkaApi';
import type { PowerCurveResponse, SessionDetail } from '@/types/api';
import {
  formatDuration,
  formatRupiah,
  formatShortId,
  formatWibDateTime,
  isValidUuid,
  maskUidHash,
} from '@/utils/format';
import { getSafeErrorState, type SafeErrorState } from '@/utils/safeError';

type CurveMetric = 'powerW' | 'voltageV' | 'currentA' | 'energyWh';

export const TransactionDetailPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { setBreadcrumb } = useOutletContext<BreadcrumbContextValue>();

  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [powerCurve, setPowerCurve] = useState<PowerCurveResponse | null>(null);
  const [curveMetric, setCurveMetric] = useState<CurveMetric>('powerW');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<SafeErrorState | null>(null);
  const [telemetryError, setTelemetryError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!sessionId || !isValidUuid(sessionId)) {
      setNotFound(true);
      setError(null);
      setDetail(null);
      setLoading(false);
      setBreadcrumb([
        { label: 'Transactions', to: '/transactions' },
        { label: 'Not Found' },
      ]);
      return;
    }
    setLoading(true);
    setNotFound(false);
    setError(null);
    setTelemetryError(null);

    const [sesRes, telRes] = await Promise.allSettled([
      sessionApi.getSessionDetail(sessionId),
      telemetryApi.getPowerCurve(sessionId),
    ]);

    if (sesRes.status === 'fulfilled') {
      const d = sesRes.value.data;
      const sid = d.sessionId || d.id || sessionId;
      setDetail(d);
      setBreadcrumb([
        { label: 'Transactions', to: '/transactions' },
        { label: formatShortId(sid) },
      ]);
    } else {
      const reason = sesRes.reason;
      if (
        reason instanceof ApiClientError &&
        (reason.status === 404 || reason.status === 400 || reason.code === 'ERR_SESSION_NOT_FOUND')
      ) {
        setNotFound(true);
        setBreadcrumb([
          { label: 'Transactions', to: '/transactions' },
          { label: 'Not Found' },
        ]);
      } else {
        setError(getSafeErrorState(reason, 'Failed to load transaction details.'));
      }
    }

    if (telRes.status === 'fulfilled') {
      setPowerCurve(telRes.value.data);
    } else {
      const e = telRes.reason;
      if (e instanceof ApiClientError && e.code === 'ERR_TELEMETRY_NOT_FOUND') {
        setTelemetryError('No telemetry data recorded for this session.');
      } else {
        setTelemetryError('Power curve data is currently unavailable.');
      }
      setPowerCurve(null);
    }

    setLoading(false);
  }, [sessionId, setBreadcrumb]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const chartData = useMemo(() => {
    const pts = powerCurve?.points ?? [];
    return pts.map((p, i) => ({
      label: formatWibDateTime(p.recordedAt).split(' ')[1]?.slice(0, 5) || String(i),
      secondaryLabel: `${formatWibDateTime(p.recordedAt)} WIB`,
      value: p[curveMetric],
    }));
  }, [powerCurve, curveMetric]);

  if (loading && !detail) {
    return <LoadingBlock label="Loading transaction details..." />;
  }

  if (notFound) {
    return (
      <ResourceNotFound
        title="Transaction not found"
        description="The transaction you are looking for does not exist or the link is invalid."
        backLabel="Back to All Transactions"
        onBack={() => navigate('/transactions', { replace: true })}
      />
    );
  }

  if (error && !detail) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/transactions')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#16202C] hover:text-[#FF6B00] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to All Transactions
        </button>
        <ErrorBanner
          message={error.message}
          requestId={error.requestId}
          onRetry={() => void loadDetail()}
        />
      </div>
    );
  }

  const breakdown = detail?.billingBreakdown ?? detail?.billing ?? null;
  const baseCost = breakdown?.baseCostRp ?? detail?.baseCostRp ?? null;
  const rentalCost = breakdown?.rentalCostRp ?? detail?.rentalCostRp ?? null;
  const energyCost = breakdown?.energyCostRp ?? detail?.energyCostRp ?? null;
  const totalCost = breakdown?.totalCostRp ?? detail?.totalCostRp ?? null;
  const plnCost = breakdown?.estimatedPlnCostRp ?? detail?.estimatedPlnCostRp ?? null;
  const displaySessionId = detail?.sessionId || detail?.id || sessionId || '-';

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#16202C] hover:text-[#FF6B00] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <div className="flex items-center gap-2.5">
          <StaleTimestampBadge updatedAt={powerCurve?.lastRecordedAt} label="Last Sample" />
          <ToolbarRefreshButton
            onClick={() => void loadDetail()}
            loading={loading && Boolean(detail)}
            ariaLabel="Refresh transaction details"
          />
        </div>
      </div>

      {detail && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Session Overview */}
          <div className="cazka-card p-6">
            <h2 className="text-base font-bold text-[#16202C]">Session Information</h2>
            <dl className="mt-4 grid grid-cols-[140px_1fr] gap-y-2.5 text-sm">
              <dt className="font-semibold text-[#747474]">Session ID</dt>
              <dd className="font-mono text-xs break-all text-[#16202C]">{displaySessionId}</dd>

              <dt className="font-semibold text-[#747474]">Status</dt>
              <dd className="font-bold text-[#FF6B00]">{detail.status}</dd>

              <dt className="font-semibold text-[#747474]">Station</dt>
              <dd className="font-semibold text-[#16202C]">
                {detail.stationName || detail.stationId}
              </dd>

              <dt className="font-semibold text-[#747474]">Locker</dt>
              <dd className="font-semibold text-[#16202C]">
                {detail.lockerLabel || detail.lockerId}
              </dd>

              <dt className="font-semibold text-[#747474]">Card UID Hash</dt>
              <dd className="font-mono text-xs text-[#16202C]">
                {maskUidHash(detail.cardUidHashMasked || detail.maskedCardUidHash || detail.cardId)}
              </dd>

              <dt className="font-semibold text-[#747474]">Start Time</dt>
              <dd className="text-[#16202C]">{formatWibDateTime(detail.startTime)} WIB</dd>

              <dt className="font-semibold text-[#747474]">End Time</dt>
              <dd className="text-[#16202C]">
                {detail.endTime ? `${formatWibDateTime(detail.endTime)} WIB` : 'In Progress'}
              </dd>

              <dt className="font-semibold text-[#747474]">Rental Duration</dt>
              <dd className="font-semibold text-[#16202C]">
                {formatDuration(detail.durationSeconds)}
              </dd>

              <dt className="font-semibold text-[#747474]">Total Energy</dt>
              <dd className="font-semibold text-[#16202C]">
                {detail.totalEnergyWh !== null && detail.totalEnergyWh !== undefined
                  ? `${detail.totalEnergyWh} Wh`
                  : 'Unavailable / Under Review'}
              </dd>
            </dl>
          </div>

          {/* Billing Breakdown (PRD 6.10 reconciled fields only) */}
          <div className="cazka-card p-6">
            <h2 className="text-base font-bold text-[#16202C]">Billing Breakdown</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="font-semibold text-[#747474]">Base Cost</dt>
                <dd className="font-semibold text-[#16202C]">{formatRupiah(baseCost)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-semibold text-[#747474]">Rental Cost</dt>
                <dd className="font-semibold text-[#16202C]">{formatRupiah(rentalCost)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-semibold text-[#747474]">Energy Cost</dt>
                <dd className="font-semibold text-[#16202C]">{formatRupiah(energyCost)}</dd>
              </div>
              <div className="flex justify-between border-t border-[#16202C]/20 pt-3 text-base">
                <dt className="font-bold text-[#16202C]">Total Cost</dt>
                <dd className="font-bold text-[#FF6B00]">{formatRupiah(totalCost)}</dd>
              </div>
              <div className="flex justify-between pt-1 text-xs">
                <dt className="font-semibold text-[#747474]">Estimated PLN Cost</dt>
                <dd className="font-semibold text-[#747474]">{formatRupiah(plnCost)}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Power Curve Section (PRD 6.11 — NO threshold or loadStatus fields) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[18px] font-semibold tracking-[0.8px] text-[#16202C]">
            Power Curve
          </h2>

          <select
            value={curveMetric}
            onChange={(e) => setCurveMetric(e.target.value as CurveMetric)}
            aria-label="Power curve metric"
            className="cazka-select rounded-[10px] border border-[#747474] bg-[#EEEEEE] pl-3 pr-9 py-1 text-xs font-semibold text-[#16202C]"
          >
            <option value="powerW">Power (W)</option>
            <option value="voltageV">Voltage (V)</option>
            <option value="currentA">Current (A)</option>
            <option value="energyWh">Accumulated Energy (Wh)</option>
          </select>
        </div>

        <AreaLineChart
          data={chartData}
          unit={
            curveMetric === 'powerW'
              ? 'W'
              : curveMetric === 'voltageV'
                ? 'V'
                : curveMetric === 'currentA'
                  ? 'A'
                  : 'Wh'
          }
          emptyMessage={telemetryError || 'No power curve samples available for this session.'}
        />
      </section>
    </div>
  );
};
