import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Edit3,
  Repeat,
  ShieldOff,
  Unlock,
} from 'lucide-react';
import type { BreadcrumbContextValue } from '@/components/layout/DashboardLayout';
import { AreaLineChart } from '@/components/ui/AreaLineChart';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { ToolbarPrimaryButton, ToolbarRefreshButton } from '@/components/ui/PageToolbar';
import {
  ErrorBanner,
  InlineErrorAlert,
  LoadingBlock,
  ResourceNotFound,
  StaleTimestampBadge,
} from '@/components/ui/StateFeedback';
import { useToast } from '@/context/ToastContext';
import {
  coreApi,
  extractArray,
  registryApi,
  sessionApi,
  telemetryApi,
} from '@/services/cazkaApi';
import type {
  Locker,
  PowerCurveResponse,
  RealtimeLockerState,
  ReplaceDeviceResponse,
  SessionSummary,
  Station,
} from '@/types/api';
import {
  formatDuration,
  formatShortId,
  formatWibDateTime,
  isValidUuid,
} from '@/utils/format';
import { getSafeErrorState, type SafeErrorState } from '@/utils/safeError';

interface LockerRouteState {
  locker?: Locker;
  stationId?: string;
  realtimeState?: RealtimeLockerState;
}

type CurveMetric = 'powerW' | 'voltageV' | 'currentA' | 'energyWh';

export const LockerDetailPage: React.FC = () => {
  const { lockerId } = useParams<{ lockerId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { setBreadcrumb } = useOutletContext<BreadcrumbContextValue>();
  const routeState = (location.state as LockerRouteState | null) ?? null;

  const [locker, setLocker] = useState<Locker | null>(routeState?.locker ?? null);
  const [realtime, setRealtime] = useState<RealtimeLockerState | null>(
    routeState?.realtimeState ?? null
  );
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [powerCurve, setPowerCurve] = useState<PowerCurveResponse | null>(null);
  const [curveMetric, setCurveMetric] = useState<CurveMetric>('powerW');

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<SafeErrorState | null>(null);
  const { showToast } = useToast();
  const [modalError, setModalError] = useState<SafeErrorState | null>(null);

  // Modals
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');
  const [forceComplete, setForceComplete] = useState(false);
  const [oosModalOpen, setOosModalOpen] = useState(false);
  const [oosReason, setOosReason] = useState('');
  const [labelModalOpen, setLabelModalOpen] = useState(false);
  const [editLabel, setEditLabel] = useState('');
  const [replaceModalOpen, setReplaceModalOpen] = useState(false);
  const [replaceReason, setReplaceReason] = useState('REPLACED_BROKEN');
  const [replacedCredentials, setReplacedCredentials] = useState<ReplaceDeviceResponse | null>(
    null
  );
  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState('REPLACED_BROKEN');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!lockerId || !isValidUuid(lockerId)) {
      setNotFound(true);
      setError(null);
      setLocker(null);
      setLoading(false);
      setBreadcrumb([
        { label: 'Lockers', to: '/lockers' },
        { label: 'Not Found' },
      ]);
      return;
    }
    setLoading(true);
    setNotFound(false);
    setError(null);

    try {
      let resolvedLocker: Locker | null = null;
      let stationId = routeState?.stationId;

      if (stationId) {
        const lRes = await registryApi.listStationLockers(stationId);
        const found = extractArray<Locker>(lRes.data).find(
          (l) => (l.lockerId || l.id) === lockerId
        );
        if (found) {
          resolvedLocker = found;
          setLocker(found);
        }
      }

      if (!resolvedLocker) {
        const stRes = await registryApi.listStations({ limit: 100 });
        const allStations = extractArray<Station>(stRes.data);
        for (const st of allStations) {
          const lRes = await registryApi.listStationLockers(st.id);
          const found = extractArray<Locker>(lRes.data).find(
            (l) => (l.lockerId || l.id) === lockerId
          );
          if (found) {
            resolvedLocker = found;
            stationId = st.id;
            setLocker(found);
            break;
          }
        }
      }

      if (!resolvedLocker || !stationId) {
        setNotFound(true);
        setBreadcrumb([
          { label: 'Lockers', to: '/lockers' },
          { label: 'Not Found' },
        ]);
        setLoading(false);
        return;
      }

      setBreadcrumb([
        { label: 'Lockers', to: '/lockers' },
        { label: resolvedLocker.label },
      ]);
      setEditLabel(resolvedLocker.label);

      const [rtRes, sesRes] = await Promise.allSettled([
        sessionApi.getStationRealtimeStates(stationId),
        sessionApi.listSessions({ stationId, page: 1, limit: 20 }),
      ]);

      let activeSessionId: string | null = null;
      if (rtRes.status === 'fulfilled') {
        const match = extractArray<RealtimeLockerState>(rtRes.value.data).find(
          (s) => s.lockerId === lockerId
        );
        setRealtime(match ?? null);
        activeSessionId = match?.currentSessionId ?? null;
      }

      let lockerSessions: SessionSummary[] = [];
      if (sesRes.status === 'fulfilled') {
        lockerSessions = extractArray<SessionSummary>(sesRes.value.data).filter(
          (s) => s.lockerId === lockerId
        );
        setSessions(lockerSessions);
      }

      const candidateIds: string[] = [];
      if (activeSessionId) candidateIds.push(activeSessionId);
      for (const ses of lockerSessions) {
        const sid = ses.sessionId || ses.id;
        if (sid && !candidateIds.includes(sid)) {
          candidateIds.push(sid);
        }
      }

      let resolvedCurve: PowerCurveResponse | null = null;
      for (const sid of candidateIds.slice(0, 5)) {
        try {
          const telRes = await telemetryApi.getPowerCurve(sid);
          if (telRes.data && (telRes.data.points?.length ?? 0) > 0) {
            resolvedCurve = telRes.data;
            break;
          }
        } catch {
          // Try next recent session if this session has no telemetry (e.g. CANCELLED_TIMEOUT)
        }
      }
      setPowerCurve(resolvedCurve);
    } catch (err) {
      setError(getSafeErrorState(err, 'Failed to load locker details.'));
    } finally {
      setLoading(false);
    }
  }, [lockerId, routeState?.stationId, setBreadcrumb]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const latestTelemetry = useMemo(() => {
    const pts = powerCurve?.points ?? [];
    return pts.length > 0 ? pts[pts.length - 1] : null;
  }, [powerCurve]);

  const chartData = useMemo(() => {
    const pts = powerCurve?.points ?? [];
    return pts.map((p, idx) => ({
      label: formatWibDateTime(p.recordedAt).split(' ')[1]?.slice(0, 5) || String(idx),
      secondaryLabel: `${formatWibDateTime(p.recordedAt)} WIB`,
      value: p[curveMetric],
    }));
  }, [powerCurve, curveMetric]);

  const handleManualUnlock = async () => {
    if (!lockerId) return;
    if (unlockReason.trim().length < 10) {
      setModalError({ message: 'Reason must be at least 10 characters for audit compliance.' });
      return;
    }
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await coreApi.manualUnlock(lockerId, {
        reason: unlockReason.trim(),
        forceCompleteActiveSession: forceComplete,
      });
      setUnlockModalOpen(false);
      setUnlockReason('');
      setForceComplete(false);
      showToast(
        'success',
        res.message || 'Unlock command sent. Refreshing locker state.',
        res.requestId
      );
      await loadData();
    } catch (err) {
      setModalError(
        getSafeErrorState(err, 'Manual unlock failed. Refresh locker state before retrying.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const getResolvedLockerId = (l: Locker) => l.lockerId || l.id || lockerId || '';
  const getResolvedAdminStatus = (l: Locker) => l.administrativeStatus || l.status || 'ACTIVE';

  const handleToggleOos = async () => {
    if (!locker) return;
    const nextStatus =
      getResolvedAdminStatus(locker) === 'OUT_OF_SERVICE' ? 'ACTIVE' : 'OUT_OF_SERVICE';
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await coreApi.updateServiceStatus(getResolvedLockerId(locker), {
        status: nextStatus,
        reason: nextStatus === 'OUT_OF_SERVICE' ? oosReason.trim() || 'MAINTENANCE' : undefined,
      });
      setLocker((prev) =>
        prev
          ? {
              ...prev,
              status: res.data?.status ?? nextStatus,
              administrativeStatus: res.data?.status ?? nextStatus,
              outOfServiceReason:
                res.data?.outOfServiceReason ??
                (nextStatus === 'OUT_OF_SERVICE' ? oosReason.trim() || 'MAINTENANCE' : null),
            }
          : prev
      );
      setOosModalOpen(false);
      setOosReason('');
      showToast('success', `Locker status updated to ${nextStatus}.`, res.requestId);
      await loadData();
    } catch (err) {
      setModalError(getSafeErrorState(err, 'Failed to update locker status.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateLabel = async () => {
    if (!locker || !editLabel.trim()) {
      setModalError({ message: 'Locker label is required.' });
      return;
    }
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await registryApi.updateLockerLabel(
        getResolvedLockerId(locker),
        editLabel.trim()
      );
      setLabelModalOpen(false);
      showToast('success', 'Locker label updated.', res.requestId);
      await loadData();
    } catch (err) {
      setModalError(getSafeErrorState(err, 'Failed to update locker label.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplaceDevice = async () => {
    if (!locker) return;
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await registryApi.replaceDevice(getResolvedLockerId(locker), replaceReason);
      setReplaceModalOpen(false);
      if (res.data?.oneTimeCredentialsBundle) {
        setReplacedCredentials(res.data);
      }
      showToast('success', 'Device replacement succeeded.', res.requestId);
      await loadData();
    } catch (err) {
      setModalError(getSafeErrorState(err, 'Device replacement failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadReplacedBundle = () => {
    if (!replacedCredentials) return;
    const content = JSON.stringify(replacedCredentials, null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const thingName =
      replacedCredentials.newDevice?.awsThingName ||
      replacedCredentials.oneTimeCredentialsBundle?.deviceId ||
      replacedCredentials.newDevice?.deviceId ||
      'device';
    a.href = url;
    a.download = `cazka-device-${thingName}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRevokeDevice = async () => {
    const devId = locker?.activeDevice?.deviceId || locker?.activeDevice?.id;
    if (!devId) return;
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await registryApi.revokeDevice(devId, revokeReason);
      setLocker((prev) =>
        prev
          ? {
              ...prev,
              status: 'OUT_OF_SERVICE',
              administrativeStatus: 'OUT_OF_SERVICE',
              outOfServiceReason: prev.outOfServiceReason || `Device revoked: ${revokeReason}`,
              latestDevice: prev.activeDevice
                ? { ...prev.activeDevice, status: 'REVOKED' }
                : prev.latestDevice,
              activeDevice: null,
            }
          : prev
      );
      setRevokeModalOpen(false);
      showToast('success', 'Device certificate revoked.', res.requestId);
      await loadData();
    } catch (err) {
      setModalError(getSafeErrorState(err, 'Device revocation failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !locker) {
    return <LoadingBlock label="Loading locker telemetry & details..." />;
  }

  if (notFound) {
    return (
      <ResourceNotFound
        title="Locker not found"
        description="The locker you are looking for does not exist or the link is invalid."
        backLabel="Back to All Lockers"
        onBack={() => navigate('/lockers', { replace: true })}
      />
    );
  }

  if (error && !locker) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/lockers')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#16202C] hover:text-[#FF6B00] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to All Lockers
        </button>
        <ErrorBanner
          message={error.message}
          requestId={error.requestId}
          onRetry={() => void loadData()}
        />
      </div>
    );
  }

  const isOos = locker ? getResolvedAdminStatus(locker) === 'OUT_OF_SERVICE' : false;
  const safetyConflict = realtime?.doorState === 'OPEN' && realtime?.relayState === 'ON';

  return (
    <div className="space-y-8">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/lockers')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#16202C] hover:text-[#FF6B00] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to All Lockers
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <StaleTimestampBadge updatedAt={realtime?.updatedAt} label="Hardware" />
          <ToolbarRefreshButton
            onClick={() => void loadData()}
            loading={loading && Boolean(locker)}
            ariaLabel="Refresh locker details"
          />
          <ToolbarPrimaryButton
            onClick={() => {
              setModalError(null);
              setUnlockModalOpen(true);
            }}
            icon={<Unlock className="h-3.5 w-3.5" />}
          >
            Manual Unlock
          </ToolbarPrimaryButton>
        </div>
      </div>

      {safetyConflict && (
        <div
          className="flex items-start gap-2.5 rounded-[10px] border border-[#FF170F] bg-[#FF170F]/15 px-4 py-3 text-sm font-semibold text-[#FF170F]"
          role="alert"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            SAFETY INCIDENT: Door is reported OPEN while Relay is ON. Physical inspection required.
          </span>
        </div>
      )}

      {/* Live Session V / I / P / E Cards (Figma exact) */}
      <section aria-labelledby="live-session-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2
            id="live-session-heading"
            className="text-[18px] font-semibold tracking-[0.8px] text-[#16202C]"
          >
            Live Session
          </h2>
          {realtime && (
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-[#16202C]/10 px-3 py-1">
                Admin: {locker ? getResolvedAdminStatus(locker) : '-'}
              </span>
              <span className="rounded-full bg-[#16202C]/10 px-3 py-1">
                Occupancy: {realtime.occupancyStatus}
              </span>
              <span className="rounded-full bg-[#16202C]/10 px-3 py-1">
                Door: {realtime.doorState}
              </span>
              <span className="rounded-full bg-[#16202C]/10 px-3 py-1">
                Lock: {realtime.lockState}
              </span>
              <span className="rounded-full bg-[#16202C]/10 px-3 py-1">
                Relay: {realtime.relayState}
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              symbol: 'V',
              label: 'Voltage',
              unit: 'Volt',
              value: latestTelemetry?.voltageV ?? null,
            },
            {
              symbol: 'I',
              label: 'Current',
              unit: 'Ampere',
              value: latestTelemetry?.currentA ?? null,
            },
            {
              symbol: 'P',
              label: 'Power',
              unit: 'Watt',
              value: latestTelemetry?.powerW ?? null,
            },
            {
              symbol: 'E',
              label: 'Energy (Accum.)',
              unit: 'Watt Hour',
              value: latestTelemetry?.energyWh ?? null,
            },
          ].map((item) => (
            <div key={item.symbol} className="cazka-card flex items-center gap-4 px-5 py-3.5">
              <span className="w-10 text-center text-[40px] font-bold italic leading-none text-[#FF6B00]">
                {item.symbol}
              </span>
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[24px] font-semibold leading-none text-[#16202C]">
                    {item.value !== null ? item.value : '--'}
                  </span>
                  <span className="text-[11px] font-semibold italic text-[#08AED6]">
                    {item.unit}
                  </span>
                </div>
                <p className="mt-1 text-[12px] font-semibold text-[#747474]">{item.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Statistics / Power Curve (Figma exact) */}
      <section aria-labelledby="locker-stats-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2
            id="locker-stats-heading"
            className="text-[18px] font-semibold tracking-[0.8px] text-[#16202C]"
          >
            Statistics (Power Curve)
          </h2>

          <select
            value={curveMetric}
            onChange={(e) => setCurveMetric(e.target.value as CurveMetric)}
            aria-label="Power curve metric"
            className="cazka-select rounded-[10px] border border-[#747474] bg-[#EEEEEE] pl-3 pr-9 py-1 text-[13px] font-semibold text-[#16202C] focus:border-[#FF6B00] focus:outline-none"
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
          emptyMessage="No telemetry points recorded for this locker's latest session."
        />
      </section>

      {/* Session History Table (Figma exact bordered style) */}
      <section aria-labelledby="locker-sessions-heading">
        <h2
          id="locker-sessions-heading"
          className="mb-3 text-[18px] font-semibold tracking-[0.8px] text-[#16202C]"
        >
          Session History
        </h2>
        <div className="cazka-table-wrap">
          <table className="cazka-table">
            <thead>
              <tr>
                <th>Timestamp (WIB)</th>
                <th>Id</th>
                <th>Status</th>
                <th>Duration</th>
                <th>Energy</th>
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#747474]">
                    No sessions recorded for this locker yet.
                  </td>
                </tr>
              ) : (
                sessions.slice(0, 8).map((s) => {
                  const sid = s.sessionId || s.id || '';
                  return (
                    <tr
                      key={sid}
                      onClick={() => {
                        if (sid) navigate(`/transactions/${sid}`);
                      }}
                      className="cursor-pointer"
                    >
                      <td>{formatWibDateTime(s.startTime)}</td>
                      <td className="font-mono text-[11px]" title={sid || undefined}>
                        {formatShortId(sid)}
                      </td>
                      <td className="font-semibold">{s.status}</td>
                      <td>{formatDuration(s.durationSeconds)}</td>
                      <td>
                        {s.totalEnergyWh !== null && s.totalEnergyWh !== undefined
                          ? `${s.totalEnergyWh} Wh`
                          : 'Unavailable'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detail Section (Figma exact: Out Of Service toggle + Device metadata + Registry actions) */}
      {locker && (
        <section aria-labelledby="locker-detail-heading" className="space-y-4">
          <h2
            id="locker-detail-heading"
            className="text-[18px] font-semibold tracking-[0.8px] text-[#16202C]"
          >
            Detail
          </h2>

          <div className="cazka-card space-y-5 p-6">
            {/* Out Of Service Toggle */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={isOos}
                onClick={() => {
                  setModalError(null);
                  setOosModalOpen(true);
                }}
                className={[
                  'relative inline-flex h-6 w-12 items-center rounded-full transition-colors cursor-pointer',
                  isOos ? 'bg-[#FF170F]' : 'bg-[#747474]',
                ].join(' ')}
              >
                <span
                  className={[
                    'inline-block h-4 w-4 transform rounded-full bg-[#EEEEEE] transition-transform',
                    isOos ? 'translate-x-7' : 'translate-x-1',
                  ].join(' ')}
                />
              </button>
              <span className="text-sm font-semibold text-[#747474]">
                Out Of Service
                {isOos && locker.outOfServiceReason ? `: ${locker.outOfServiceReason}` : ''}
              </span>
            </div>

            <dl className="grid max-w-2xl grid-cols-[120px_12px_1fr] items-center gap-y-3 text-sm">
              {(() => {
                const displayDevice = locker.activeDevice ?? locker.latestDevice ?? null;
                const deviceStatus = displayDevice?.status || 'NONE';
                const addedAtIso = locker.createdAt || displayDevice?.activatedAt;
                return (
                  <>
                    <dt className="font-semibold text-[#747474]">Device Name</dt>
                    <dd className="font-semibold text-[#747474]">:</dd>
                    <dd className="font-semibold text-[#16202C]">{locker.label}</dd>

                    <dt className="font-semibold text-[#747474]">Device ID</dt>
                    <dd className="font-semibold text-[#747474]">:</dd>
                    <dd className="break-all font-medium text-[#16202C]">
                      {displayDevice?.awsThingName ||
                        displayDevice?.deviceId ||
                        displayDevice?.id ||
                        'No device bound'}
                    </dd>

                    <dt className="font-semibold text-[#747474]">Device Status</dt>
                    <dd className="font-semibold text-[#747474]">:</dd>
                    <dd>
                      <span
                        className={[
                          'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
                          deviceStatus === 'ACTIVE'
                            ? 'bg-[#00C31D]/15 text-[#00C31D]'
                            : deviceStatus === 'REVOKED'
                              ? 'bg-[#FF170F]/15 text-[#FF170F]'
                              : 'bg-[#747474]/15 text-[#747474]',
                        ].join(' ')}
                      >
                        {deviceStatus}
                      </span>
                    </dd>

                    <dt className="font-semibold text-[#747474]">Added At</dt>
                    <dd className="font-semibold text-[#747474]">:</dd>
                    <dd className="font-medium tabular-nums text-[#16202C]">
                      {addedAtIso ? `${formatWibDateTime(addedAtIso)} WIB` : '-'}
                    </dd>
                  </>
                );
              })()}
            </dl>

            <div className="flex flex-wrap gap-3 pt-2 border-t border-[#16202C]/10">
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setLabelModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#747474] px-3.5 py-2 text-xs font-semibold text-[#16202C] hover:bg-white cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Label
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setReplaceModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#FF6B00] px-3.5 py-2 text-xs font-semibold text-[#FF6B00] hover:bg-[#FF6B00]/10 cursor-pointer"
              >
                <Repeat className="h-3.5 w-3.5" />
                Replace Device
              </button>
              {locker.activeDevice && locker.activeDevice.status === 'ACTIVE' && (
                <button
                  type="button"
                  onClick={() => {
                    setModalError(null);
                    setRevokeModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#FF170F] px-3.5 py-2 text-xs font-semibold text-[#FF170F] hover:bg-[#FF170F]/10 cursor-pointer"
                >
                  <ShieldOff className="h-3.5 w-3.5" />
                  Revoke Device
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Manual Unlock Confirmation Modal */}
      <ConfirmModal
        open={unlockModalOpen}
        title={locker?.label ? `Manual Unlock: ${locker.label}` : 'Manual Unlock'}
        description="Administrative physical override. Sending an unlock command does not guarantee physical lock movement; verify locker state after refresh."
        confirmLabel="Send Unlock Command"
        danger
        loading={submitting}
        onConfirm={() => void handleManualUnlock()}
        onCancel={() => setUnlockModalOpen(false)}
      >
        <div className="space-y-3">
          {modalError && (
            <InlineErrorAlert message={modalError.message} requestId={modalError.requestId} />
          )}
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="unlock-reason" className="block text-xs font-bold text-[#16202C]">
                Reason (minimum 10 characters)
              </label>
              <span
                className={`text-[11px] font-semibold tabular-nums ${
                  unlockReason.trim().length >= 10 ? 'text-[#00C31D]' : 'text-[#747474]'
                }`}
              >
                {unlockReason.trim().length}/10
              </span>
            </div>
            <input
              id="unlock-reason"
              type="text"
              value={unlockReason}
              onChange={(e) => setUnlockReason(e.target.value)}
              placeholder="e.g. Customer lost RFID card at station"
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-2 text-sm text-[#16202C]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#16202C]">
            <input
              type="checkbox"
              checked={forceComplete}
              onChange={(e) => setForceComplete(e.target.checked)}
            />
            Force complete active session (if any)
          </label>
        </div>
      </ConfirmModal>

      {/* Out Of Service Confirmation Modal */}
      <ConfirmModal
        open={oosModalOpen}
        title={isOos ? `Set ${locker?.label} ACTIVE` : `Set ${locker?.label} OUT OF SERVICE`}
        description={
          isOos
            ? 'Returning this locker to ACTIVE will allow new customer Tap In sessions.'
            : 'Setting this locker OUT OF SERVICE prevents new Tap In transactions until reactivated.'
        }
        confirmLabel={isOos ? 'Activate Locker' : 'Set Out Of Service'}
        danger={!isOos}
        loading={submitting}
        onConfirm={() => void handleToggleOos()}
        onCancel={() => setOosModalOpen(false)}
      >
        <div className="space-y-3">
          {modalError && (
            <InlineErrorAlert message={modalError.message} requestId={modalError.requestId} />
          )}
          {!isOos && (
            <div>
              <label htmlFor="oos-reason" className="block text-xs font-bold text-[#16202C]">
                Reason
              </label>
              <input
                id="oos-reason"
                type="text"
                value={oosReason}
                onChange={(e) => setOosReason(e.target.value)}
                placeholder="e.g. Solenoid maintenance"
                className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-2 text-sm text-[#16202C]"
              />
            </div>
          )}
        </div>
      </ConfirmModal>

      {/* Edit Label Modal */}
      <ConfirmModal
        open={labelModalOpen}
        title="Update Locker Label"
        description="Change the display label of this locker."
        confirmLabel="Save Label"
        loading={submitting}
        onConfirm={() => void handleUpdateLabel()}
        onCancel={() => setLabelModalOpen(false)}
      >
        <div className="space-y-3">
          {modalError && (
            <InlineErrorAlert message={modalError.message} requestId={modalError.requestId} />
          )}
          <input
            type="text"
            value={editLabel}
            onChange={(e) => setEditLabel(e.target.value)}
            className="w-full rounded-[8px] border border-[#747474] bg-white px-3 py-2 text-sm text-[#16202C]"
          />
        </div>
      </ConfirmModal>

      {/* Replace Device Modal */}
      <ConfirmModal
        open={replaceModalOpen}
        title={locker?.label ? `Replace Device: ${locker.label}` : 'Replace Device'}
        description="Revokes the current ESP32 device binding and provisions a replacement device while keeping locker identity intact."
        confirmLabel="Replace Device"
        danger
        loading={submitting}
        onConfirm={() => void handleReplaceDevice()}
        onCancel={() => setReplaceModalOpen(false)}
      >
        <div className="space-y-3">
          {modalError && (
            <InlineErrorAlert message={modalError.message} requestId={modalError.requestId} />
          )}
          <div>
            <label htmlFor="replace-reason" className="block text-xs font-bold text-[#16202C]">
              Reason
            </label>
            <select
              id="replace-reason"
              value={replaceReason}
              onChange={(e) => setReplaceReason(e.target.value)}
              className="cazka-select mt-1 w-full rounded-[8px] border border-[#747474] bg-white pl-3 pr-9 py-2 text-sm font-medium text-[#16202C]"
            >
              <option value="REPLACED_BROKEN">Hardware Broken (REPLACED_BROKEN)</option>
              <option value="LOST_OR_STOLEN">Lost or Stolen (LOST_OR_STOLEN)</option>
              <option value="SECRET_KEY_MISSED">Secret Key Lost (SECRET_KEY_MISSED)</option>
            </select>
          </div>
        </div>
      </ConfirmModal>

      {/* Revoke Device Modal */}
      <ConfirmModal
        open={revokeModalOpen}
        title={
          locker?.activeDevice?.awsThingName
            ? `Revoke Device: ${locker.activeDevice.awsThingName}`
            : 'Revoke Device'
        }
        description="Permanently revokes this device certificate. Revoked devices cannot reconnect."
        confirmLabel="Revoke Device"
        danger
        loading={submitting}
        onConfirm={() => void handleRevokeDevice()}
        onCancel={() => setRevokeModalOpen(false)}
      >
        <div className="space-y-3">
          {modalError && (
            <InlineErrorAlert message={modalError.message} requestId={modalError.requestId} />
          )}
          <div>
            <label htmlFor="revoke-reason" className="block text-xs font-bold text-[#16202C]">
              Reason
            </label>
            <select
              id="revoke-reason"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              className="cazka-select mt-1 w-full rounded-[8px] border border-[#747474] bg-white pl-3 pr-9 py-2 text-sm font-medium text-[#16202C]"
            >
              <option value="REPLACED_BROKEN">Hardware Broken (REPLACED_BROKEN)</option>
              <option value="LOST_OR_STOLEN">Lost or Stolen (LOST_OR_STOLEN)</option>
              <option value="SECRET_KEY_MISSED">Secret Key Lost (SECRET_KEY_MISSED)</option>
            </select>
          </div>
        </div>
      </ConfirmModal>

      {/* One-Time Credentials Bundle Modal after Replace Device */}
      {replacedCredentials &&
        createPortal(
          <div
            className="cazka-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-[#16202C]/65 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
          >
            <div className="cazka-modal-enter w-full max-w-lg overflow-hidden rounded-[16px] bg-white shadow-[0_20px_50px_rgba(22,32,44,0.3)] border border-[#16202C]/10">
              <div className="flex items-start gap-3 px-6 pt-5 pb-4 border-b border-[#16202C]/8">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FF170F]/10">
                  <AlertTriangle className="h-5 w-5 text-[#FF170F]" />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-[#16202C]">
                    One-Time Device Credentials ({locker?.label || 'Replacement Device'})
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-[#FF170F]">
                    WARNING: The private key is displayed ONLY ONCE and is never saved in browser
                    storage. Download it now before closing.
                  </p>
                </div>
              </div>

              <div className="px-6 py-5">
                <div className="space-y-2 rounded-[10px] bg-[#16202C] p-4 text-xs text-[#EEEEEE]">
                  <p>
                    <span className="text-[#08AED6]">Thing Name:</span>{' '}
                    {replacedCredentials.newDevice?.awsThingName ||
                      replacedCredentials.oneTimeCredentialsBundle?.deviceId ||
                      '-'}
                  </p>
                  <p>
                    <span className="text-[#08AED6]">Device ID:</span>{' '}
                    {replacedCredentials.newDevice?.deviceId ||
                      replacedCredentials.newDevice?.id ||
                      '-'}
                  </p>
                  <p>
                    <span className="text-[#08AED6]">IoT Endpoint:</span>{' '}
                    {replacedCredentials.oneTimeCredentialsBundle?.iotEndpoint ||
                      replacedCredentials.oneTimeCredentialsBundle?.mqttBrokerEndpoint ||
                      '-'}
                  </p>
                  <p>
                    <span className="text-[#08AED6]">Certificate ID:</span>{' '}
                    {replacedCredentials.newDevice?.awsCertificateId ||
                      replacedCredentials.newDevice?.certificateId ||
                      '-'}
                  </p>
                  {(replacedCredentials.oneTimeCredentialsBundle?.privateKeyPem ||
                    replacedCredentials.oneTimeCredentialsBundle?.privKey) && (
                    <p className="text-[#FF6B00]">
                      Private key PEM included in downloadable bundle.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 bg-[#F6F6F6] px-6 py-4 border-t border-[#16202C]/8">
                <button
                  type="button"
                  onClick={handleDownloadReplacedBundle}
                  className="inline-flex items-center gap-2 rounded-[10px] bg-[#08AED6] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  Download JSON
                </button>
                <button
                  type="button"
                  onClick={() => setReplacedCredentials(null)}
                  className="rounded-[10px] bg-[#16202C] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
                >
                  I Have Saved It (Close)
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
