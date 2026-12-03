import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronRight,
  Download,
  Filter,
  Plus,
  X,
} from 'lucide-react';
import { HighlightText } from '@/components/ui/HighlightText';
import {
  PageToolbar,
  TOOLBAR_SELECT_CLASS,
  ToolbarRefreshButton,
  ToolbarSearchInput,
} from '@/components/ui/PageToolbar';
import { PaginationBar } from '@/components/ui/PaginationBar';
import {
  EmptyBlock,
  ErrorBanner,
  InlineErrorAlert,
  LoadingBlock,
} from '@/components/ui/StateFeedback';
import { useToast } from '@/context/ToastContext';
import { extractArray, registryApi, sessionApi } from '@/services/cazkaApi';
import type {
  Locker,
  ProvisionLockerResponse,
  RealtimeLockerState,
  Station,
} from '@/types/api';
import { getSafeErrorState, type SafeErrorState } from '@/utils/safeError';

type LockerStatusFilter = 'ALL' | 'AVAILABLE' | 'OCCUPIED' | 'OUT_OF_SERVICE';

export const LockersPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [stations, setStations] = useState<Station[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string>('');
  const [lockers, setLockers] = useState<Locker[]>([]);
  const [realtimeStates, setRealtimeStates] = useState<Record<string, RealtimeLockerState>>({});

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<LockerStatusFilter>('ALL');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState<SafeErrorState | null>(null);

  // Add Locker Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [provisioning, setProvisioning] = useState(false);
  const [provisionError, setProvisionError] = useState<SafeErrorState | null>(null);
  // One-time credential display (component-local state only, cleared on close, never stored)
  const [oneTimeBundle, setOneTimeBundle] = useState<ProvisionLockerResponse | null>(null);

  const loadStations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await registryApi.listStations({ limit: 100 });
      const list = extractArray<Station>(res.data);
      setStations(list);
      if (list.length > 0 && !selectedStationId) {
        setSelectedStationId(list[0].id);
      } else if (list.length === 0) {
        setLoading(false);
      }
    } catch (err) {
      setError(getSafeErrorState(err, 'Failed to load stations.'));
      setLoading(false);
    }
  }, [selectedStationId]);

  useEffect(() => {
    void loadStations();
  }, [loadStations]);

  const loadLockers = useCallback(async () => {
    if (!selectedStationId) return;
    setLoading(true);
    setError(null);

    const [lockersRes, statesRes] = await Promise.allSettled([
      registryApi.listStationLockers(selectedStationId),
      sessionApi.getStationRealtimeStates(selectedStationId),
    ]);

    if (lockersRes.status === 'fulfilled') {
      setLockers(extractArray<Locker>(lockersRes.value.data));
    } else {
      setError(getSafeErrorState(lockersRes.reason, 'Failed to load lockers.'));
    }

    if (statesRes.status === 'fulfilled') {
      const map: Record<string, RealtimeLockerState> = {};
      for (const st of extractArray<RealtimeLockerState>(statesRes.value.data)) {
        map[st.lockerId] = st;
      }
      setRealtimeStates(map);
    } else {
      setRealtimeStates({});
    }

    setLoading(false);
    setHasLoadedOnce(true);
  }, [selectedStationId]);

  useEffect(() => {
    void loadLockers();
  }, [loadLockers]);

  const getLockerId = (l: Locker) => l.lockerId || l.id || '';
  const getLockerAdminStatus = (l: Locker) => l.administrativeStatus || l.status || 'ACTIVE';

  const filteredLockers = useMemo(() => {
    return lockers.filter((locker) => {
      const lid = getLockerId(locker);
      const adminStatus = getLockerAdminStatus(locker);
      const state = realtimeStates[lid];
      const q = search.trim().toLowerCase();
      const visualStatusLabel =
        adminStatus === 'OUT_OF_SERVICE'
          ? 'out of service'
          : state?.occupancyStatus === 'OCCUPIED'
            ? 'in use'
            : 'available';
      const matchesSearch =
        !q ||
        locker.label.toLowerCase().includes(q) ||
        lid.toLowerCase().includes(q) ||
        visualStatusLabel.includes(q) ||
        (locker.activeDevice?.awsThingName ?? '').toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'OUT_OF_SERVICE') {
        return adminStatus === 'OUT_OF_SERVICE';
      }
      if (adminStatus === 'OUT_OF_SERVICE') return false;
      const occupancy = state?.occupancyStatus ?? 'AVAILABLE';
      return occupancy === statusFilter;
    });
  }, [lockers, realtimeStates, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredLockers.length / limit));
  const pagedLockers = filteredLockers.slice((page - 1) * limit, page * limit);

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStationId || !newLabel.trim()) {
      setProvisionError({ message: 'Locker label is required.' });
      return;
    }
    setProvisioning(true);
    setProvisionError(null);
    try {
      const labelToCreate = newLabel.trim();
      const res = await registryApi.provisionLocker(selectedStationId, labelToCreate);
      setAddModalOpen(false);
      setNewLabel('');
      setOneTimeBundle(res.data);
      showToast('success', `Locker "${labelToCreate}" provisioned.`, res.requestId);
      void loadLockers();
    } catch (err) {
      setProvisionError(getSafeErrorState(err, 'Unable to provision locker right now.'));
    } finally {
      setProvisioning(false);
    }
  };

  const handleDownloadBundle = () => {
    if (!oneTimeBundle) return;
    const blob = new Blob([JSON.stringify(oneTimeBundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${oneTimeBundle.locker?.label || 'cazka-locker'}-credentials.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getVisualStatus = (locker: Locker) => {
    const rt = realtimeStates[getLockerId(locker)];
    if (getLockerAdminStatus(locker) === 'OUT_OF_SERVICE') {
      return { label: 'Out Of Service', color: '#FF170F' };
    }
    if (!locker.activeDevice && locker.latestDevice?.status === 'REVOKED') {
      return { label: 'Device Revoked', color: '#FF170F' };
    }
    if (rt?.occupancyStatus === 'OCCUPIED') {
      return { label: 'In Use', color: '#08AED6' };
    }
    return { label: 'Available', color: '#00C31D' };
  };

  return (
    <div className="space-y-6">
      {/* Unified Page Toolbar */}
      <PageToolbar
        title="All Lockers"
        leftExtra={
          stations.length > 0 ? (
            <select
              value={selectedStationId}
              onChange={(e) => {
                setSelectedStationId(e.target.value);
                setPage(1);
              }}
              aria-label="Select station"
              className={TOOLBAR_SELECT_CLASS}
            >
              {stations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          ) : null
        }
      >
        <div className="relative flex items-center">
          <Filter className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#747474]" />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as LockerStatusFilter);
              setPage(1);
            }}
            aria-label="Filter by status"
            className={`${TOOLBAR_SELECT_CLASS} pl-8 pr-4`}
          >
            <option value="ALL">All Status</option>
            <option value="AVAILABLE">Available</option>
            <option value="OCCUPIED">In Use</option>
            <option value="OUT_OF_SERVICE">Out Of Service</option>
          </select>
        </div>

        <ToolbarSearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search locker..."
          ariaLabel="Search lockers"
        />

        <ToolbarRefreshButton
          onClick={() => void loadLockers()}
          loading={loading && hasLoadedOnce}
          ariaLabel="Refresh lockers"
        />
      </PageToolbar>

      {error && (
        <ErrorBanner
          message={error.message}
          requestId={error.requestId}
          onRetry={() => void loadLockers()}
        />
      )}

      {loading && !hasLoadedOnce ? (
        <LoadingBlock label="Loading station lockers..." />
      ) : stations.length === 0 ? (
        <EmptyBlock
          title="No stations registered yet"
          subtitle="Create a station first in Settings (Owner only) before provisioning lockers."
        />
      ) : pagedLockers.length === 0 ? (
        <EmptyBlock
          title="No lockers found"
          subtitle="Adjust your search or status filter, or provision a new locker below."
        />
      ) : (
        <>
          {/* 4-Column Locker Card Grid (Figma exact) */}
          <div
            key={`lockers-${page}-${limit}`}
            className="cazka-pagination-enter grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {pagedLockers.map((locker) => {
              const lid = getLockerId(locker);
              const status = getVisualStatus(locker);
              const rt = realtimeStates[lid];
              const isRelayConflict = rt?.doorState === 'OPEN' && rt?.relayState === 'ON';

              return (
                <button
                  key={lid}
                  type="button"
                  onClick={() =>
                    navigate(`/lockers/${lid}`, {
                      state: { locker, stationId: selectedStationId, realtimeState: rt },
                    })
                  }
                  className="cazka-card-hover flex h-[78px] w-full items-center justify-between px-4 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold tracking-[0.6px] text-[#FF6B00]">
                      <HighlightText text={locker.label} query={search} />
                    </p>
                    <p
                      className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold"
                      style={{ color: status.color }}
                    >
                      <span>●</span>
                      <span>{status.label}</span>
                      {isRelayConflict && (
                        <AlertTriangle
                          className="h-3.5 w-3.5 text-[#FF170F]"
                          aria-label="Safety warning: door open while relay is ON"
                        />
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-baseline gap-1 text-right leading-none">
                      <span className="text-[24px] font-semibold tabular-nums text-[#16202C]">
                        --
                      </span>
                      <span className="text-[11px] font-semibold italic text-[#08AED6]">Wh</span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#16202C]" />
                  </div>
                </button>
              );
            })}
          </div>

          <PaginationBar
            page={page}
            totalPages={totalPages}
            totalItems={filteredLockers.length}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={(val) => {
              setLimit(val);
              setPage(1);
            }}
          />
        </>
      )}

      {/* Full-Width Orange CTA Button (Figma exact: + Add New Locker) */}
      <button
        type="button"
        disabled={!selectedStationId}
        onClick={() => {
          setProvisionError(null);
          setAddModalOpen(true);
        }}
        className="flex h-[54px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#FF6B00] text-[18px] font-semibold tracking-[0.8px] text-[#EEEEEE] shadow-[0_3px_10px_rgba(255,107,0,0.3)] transition-colors hover:bg-[#e86100] disabled:opacity-50 cursor-pointer"
      >
        <Plus className="h-5 w-5" />
        <span>Add New Locker</span>
      </button>

      {/* Provision Locker Modal */}
      {addModalOpen &&
        createPortal(
          <div
            className="cazka-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-[#16202C]/55 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget && !provisioning) setAddModalOpen(false);
            }}
          >
            <div className="cazka-modal-enter w-full max-w-md overflow-hidden rounded-[16px] bg-white shadow-[0_20px_50px_rgba(22,32,44,0.28)] border border-[#16202C]/10">
              <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-[#16202C]/8">
                <h3 className="text-[16px] font-bold text-[#16202C]">Provision New Locker</h3>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-lg p-1.5 text-[#747474] transition-colors duration-200 hover:bg-[#16202C]/8 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={(e) => void handleProvision(e)}>
                <div className="px-6 py-5 space-y-4">
                  <p className="text-[14px] font-medium leading-relaxed text-[#334155]">
                    Add a new locker to this station. Device credentials will only be displayed once
                    upon creation.
                  </p>
                  {provisionError && (
                    <InlineErrorAlert
                      message={provisionError.message}
                      requestId={provisionError.requestId}
                    />
                  )}
                  <div>
                    <label
                      htmlFor="locker-label-input"
                      className="block text-xs font-bold text-[#16202C]"
                    >
                      Locker Label
                    </label>
                    <input
                      id="locker-label-input"
                      type="text"
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder="e.g. CZK-A-05"
                      required
                      className="mt-1.5 w-full rounded-[10px] border border-[#16202C]/25 bg-white px-3.5 py-2 text-sm font-medium text-[#16202C] focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2.5 bg-[#F6F6F6] px-6 py-4 border-t border-[#16202C]/8">
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(false)}
                    disabled={provisioning}
                    className="rounded-[10px] border border-[#16202C]/20 bg-white px-4 py-2 text-xs font-semibold text-[#16202C] hover:bg-[#EEEEEE] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={provisioning}
                    className="rounded-[10px] bg-[#FF6B00] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e86100] disabled:opacity-50 cursor-pointer"
                  >
                    {provisioning ? 'Provisioning...' : 'Provision Locker'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* One-Time Credentials Bundle Modal (PRD 6.4 strict security) */}
      {oneTimeBundle &&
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
                    One-Time Device Credentials ({oneTimeBundle.locker?.label})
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
                    {oneTimeBundle.device?.awsThingName ||
                      oneTimeBundle.credentials?.thingName ||
                      '-'}
                  </p>
                  <p>
                    <span className="text-[#08AED6]">Device ID:</span>{' '}
                    {oneTimeBundle.device?.deviceId || oneTimeBundle.device?.id || '-'}
                  </p>
                  <p>
                    <span className="text-[#08AED6]">IoT Endpoint:</span>{' '}
                    {oneTimeBundle.oneTimeCredentialsBundle?.iotEndpoint ||
                      oneTimeBundle.oneTimeCredentialsBundle?.mqttBrokerEndpoint ||
                      oneTimeBundle.credentials?.iotEndpoint ||
                      '-'}
                  </p>
                  <p>
                    <span className="text-[#08AED6]">Certificate ID:</span>{' '}
                    {oneTimeBundle.device?.awsCertificateId ||
                      oneTimeBundle.device?.certificateId ||
                      '-'}
                  </p>
                  {(oneTimeBundle.oneTimeCredentialsBundle?.privateKeyPem ||
                    oneTimeBundle.credentials?.privateKeyPem) && (
                    <p className="text-[#FF6B00]">
                      Private key PEM included in downloadable bundle.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 bg-[#F6F6F6] px-6 py-4 border-t border-[#16202C]/8">
                <button
                  type="button"
                  onClick={handleDownloadBundle}
                  className="inline-flex items-center gap-2 rounded-[10px] bg-[#08AED6] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  Download JSON
                </button>
                <button
                  type="button"
                  onClick={() => setOneTimeBundle(null)}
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
