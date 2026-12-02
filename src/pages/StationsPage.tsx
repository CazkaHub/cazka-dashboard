import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { HighlightText } from '@/components/ui/HighlightText';
import {
  PageToolbar,
  ToolbarPrimaryButton,
  ToolbarRefreshButton,
  ToolbarSearchInput,
} from '@/components/ui/PageToolbar';
import { ErrorBanner, InlineErrorAlert, LoadingBlock } from '@/components/ui/StateFeedback';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { extractArray, registryApi } from '@/services/cazkaApi';
import type { Station } from '@/types/api';
import { getSafeErrorState, type SafeErrorState } from '@/utils/safeError';

export const StationsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isOwner = user?.role === 'OWNER';

  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SafeErrorState | null>(null);
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [stationName, setStationName] = useState('');
  const [stationAddress, setStationAddress] = useState('');
  const [stationTimezone, setStationTimezone] = useState('Asia/Jakarta');

  const [editing, setEditing] = useState<Station | null>(null);
  const [editName, setEditName] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<SafeErrorState | null>(null);

  const loadStations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await registryApi.listStations({ limit: 100 });
      setStations(extractArray<Station>(res.data));
    } catch (err) {
      setError(getSafeErrorState(err, 'Failed to load stations.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStations();
  }, [loadStations]);

  const visibleStations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return stations;
    return stations.filter(
      (st) =>
        st.name.toLowerCase().includes(q) ||
        st.address.toLowerCase().includes(q) ||
        st.timezone.toLowerCase().includes(q) ||
        st.status.toLowerCase().includes(q)
    );
  }, [stations, search]);

  const handleCreateStation = async () => {
    if (!stationName.trim() || !stationAddress.trim()) {
      setFormError({ message: 'Station name and address are required.' });
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const createdName = stationName.trim();
      const res = await registryApi.createStation({
        name: createdName,
        address: stationAddress.trim(),
        timezone: stationTimezone.trim() || 'Asia/Jakarta',
      });
      setCreateOpen(false);
      setStationName('');
      setStationAddress('');
      showToast('success', `Station "${createdName}" created.`, res.requestId);
      void loadStations();
    } catch (err) {
      setFormError(getSafeErrorState(err, 'Failed to create station.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStation = async () => {
    if (!editing || !editName.trim() || !editAddress.trim()) {
      setFormError({ message: 'Station name and address are required.' });
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const updatedName = editName.trim();
      const res = await registryApi.updateStation(editing.id, {
        name: updatedName,
        address: editAddress.trim(),
        status: editStatus,
      });
      setEditing(null);
      showToast('success', `Station "${updatedName}" updated.`, res.requestId);
      void loadStations();
    } catch (err) {
      setFormError(getSafeErrorState(err, 'Failed to update station.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageToolbar title="Station Management">
        <ToolbarSearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search station, address..."
          ariaLabel="Search stations"
        />
        <ToolbarRefreshButton
          onClick={() => void loadStations()}
          loading={loading && stations.length > 0}
          ariaLabel="Refresh stations"
        />
        {isOwner && (
          <ToolbarPrimaryButton
            onClick={() => {
              setFormError(null);
              setCreateOpen(true);
            }}
            icon={<Plus className="h-4 w-4" />}
          >
            Add Station
          </ToolbarPrimaryButton>
        )}
      </PageToolbar>

      {error && (
        <ErrorBanner
          message={error.message}
          requestId={error.requestId}
          onRetry={() => void loadStations()}
        />
      )}

      {loading && stations.length === 0 ? (
        <LoadingBlock label="Loading stations..." />
      ) : (
        <div className="cazka-table-wrap pt-1">
          <table className="cazka-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Address</th>
                <th>Timezone</th>
                <th>Status</th>
                <th>Lockers</th>
              </tr>
            </thead>
            <tbody>
              {visibleStations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#747474]">
                    {search.trim() ? 'No stations match your search.' : 'No stations found.'}
                  </td>
                </tr>
              ) : (
                visibleStations.map((st) => (
                  <tr
                    key={st.id}
                    onClick={() => {
                      if (!isOwner) return;
                      setFormError(null);
                      setEditing(st);
                      setEditName(st.name);
                      setEditAddress(st.address);
                      setEditStatus(st.status);
                    }}
                    title={isOwner ? 'Click to edit station' : undefined}
                    className={isOwner ? 'cursor-pointer' : ''}
                  >
                    <td className="font-semibold text-[#FF6B00]">
                      <HighlightText text={st.name} query={search} />
                    </td>
                    <td>
                      <HighlightText text={st.address} query={search} />
                    </td>
                    <td>
                      <HighlightText text={st.timezone} query={search} />
                    </td>
                    <td>
                      <span
                        className={
                          st.status === 'ACTIVE'
                            ? 'font-semibold text-[#00C31D]'
                            : 'font-semibold text-[#FF170F]'
                        }
                      >
                        <HighlightText text={st.status} query={search} />
                      </span>
                    </td>
                    <td>{st.totalLockers ?? '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Station Modal */}
      <ConfirmModal
        open={createOpen}
        title="Add New Station"
        description="Create a new CAZKA physical charging station."
        confirmLabel="Create Station"
        loading={submitting}
        onConfirm={() => void handleCreateStation()}
        onCancel={() => setCreateOpen(false)}
      >
        <div className="space-y-3">
          {formError && (
            <InlineErrorAlert message={formError.message} requestId={formError.requestId} />
          )}
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Station Name</label>
            <input
              type="text"
              value={stationName}
              onChange={(e) => setStationName(e.target.value)}
              placeholder="e.g. CAZKA Kampus A"
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Address</label>
            <input
              type="text"
              value={stationAddress}
              onChange={(e) => setStationAddress(e.target.value)}
              placeholder="Jl. Raya ..."
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Timezone</label>
            <input
              type="text"
              value={stationTimezone}
              onChange={(e) => setStationTimezone(e.target.value)}
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
        </div>
      </ConfirmModal>

      {/* Edit Station Modal */}
      <ConfirmModal
        open={Boolean(editing)}
        title={editing?.name ? `Edit Station: ${editing.name}` : 'Edit Station'}
        description="Update station details or operational status."
        confirmLabel="Save Changes"
        loading={submitting}
        onConfirm={() => void handleUpdateStation()}
        onCancel={() => setEditing(null)}
      >
        <div className="space-y-3">
          {formError && (
            <InlineErrorAlert message={formError.message} requestId={formError.requestId} />
          )}
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Station Name</label>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Address</label>
            <input
              type="text"
              value={editAddress}
              onChange={(e) => setEditAddress(e.target.value)}
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Status</label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
              className="cazka-select mt-1 w-full rounded-[8px] border border-[#747474] bg-white pl-3 pr-9 py-1.5 text-sm"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>
        </div>
      </ConfirmModal>
    </div>
  );
};
