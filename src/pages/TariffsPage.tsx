import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock, Plus } from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import {
  PageToolbar,
  ToolbarPrimaryButton,
  ToolbarRefreshButton,
} from '@/components/ui/PageToolbar';
import { ErrorBanner, InlineErrorAlert, LoadingBlock } from '@/components/ui/StateFeedback';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { billingApi, extractArray } from '@/services/cazkaApi';
import type { Tariff } from '@/types/api';
import {
  formatRupiah,
  formatWibDateTime,
  getTomorrowWibDateString,
} from '@/utils/format';
import { getSafeErrorState, type SafeErrorState } from '@/utils/safeError';

type TariffRowStatus = 'ACTIVE' | 'INCOMING' | 'EXPIRED';

function resolveTariffStatus(
  tariff: Tariff,
  activeTariffId: string | undefined
): TariffRowStatus {
  if (tariff.status === 'ACTIVE' || tariff.status === 'INCOMING' || tariff.status === 'EXPIRED') {
    return tariff.status;
  }
  const effMs = new Date(tariff.effectiveFrom).getTime();
  if (!Number.isNaN(effMs) && effMs > Date.now()) {
    return 'INCOMING';
  }
  if (activeTariffId && tariff.id === activeTariffId) {
    return 'ACTIVE';
  }
  return 'EXPIRED';
}

export const TariffsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isOwner = user?.role === 'OWNER';
  const tomorrowWib = getTomorrowWibDateString();

  const [activeTariff, setActiveTariff] = useState<Tariff | null>(null);
  const [history, setHistory] = useState<Tariff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SafeErrorState | null>(null);

  // Create Global Tariff Modal (OWNER only)
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [baseFeeRp, setBaseFeeRp] = useState('2000');
  const [energyRateRpPerWh, setEnergyRateRpPerWh] = useState('20');
  const [rentalRateRpPerMinute, setRentalRateRpPerMinute] = useState('100');
  const [minBalanceRequiredRp, setMinBalanceRequiredRp] = useState('10000');
  const [plnCostRpPerKwh, setPlnCostRpPerKwh] = useState('1700');
  const [effectiveDate, setEffectiveDate] = useState(tomorrowWib);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<SafeErrorState | null>(null);
  const [revertingTariff, setRevertingTariff] = useState<Tariff | null>(null);
  const [revertDate, setRevertDate] = useState(tomorrowWib);
  const [revertError, setRevertError] = useState<SafeErrorState | null>(null);

  const { orderedHistory, incomingTariff, latestIncomingId } = useMemo(() => {
    const activeId = activeTariff?.id;
    let chosenIncoming: Tariff | null = null;

    // Pick at most ONE incoming tariff (prefer backend status === 'INCOMING', fallback to latest future entry)
    const explicitIncoming = history.find((t) => t.status === 'INCOMING');
    if (explicitIncoming) {
      chosenIncoming = explicitIncoming;
    } else {
      for (const t of history) {
        if (activeId && t.id === activeId) continue;
        const effMs = new Date(t.effectiveFrom).getTime();
        if (!Number.isNaN(effMs) && effMs > Date.now()) {
          chosenIncoming = t;
          break;
        }
      }
    }

    const incomingId = chosenIncoming?.id;
    const currentRows: Tariff[] = [];
    const incomingRows: Tariff[] = [];
    const pastRows: Tariff[] = [];

    for (const t of history) {
      if ((activeId && t.id === activeId) || (!activeId && t.status === 'ACTIVE')) {
        currentRows.push(t);
      } else if (incomingId && t.id === incomingId) {
        incomingRows.push(t);
      } else {
        pastRows.push(t);
      }
    }

    return {
      orderedHistory: [...currentRows, ...incomingRows, ...pastRows],
      incomingTariff: chosenIncoming,
      latestIncomingId: incomingId,
    };
  }, [history, activeTariff?.id]);

  const loadTariffs = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [activeRes, histRes] = await Promise.allSettled([
      billingApi.getActiveTariff(),
      billingApi.getTariffHistory({ page: 1, limit: 50 }),
    ]);

    if (activeRes.status === 'fulfilled') {
      setActiveTariff(activeRes.value.data);
    } else {
      setActiveTariff(null);
      setError(getSafeErrorState(activeRes.reason, 'Failed to load active tariff.'));
    }

    if (histRes.status === 'fulfilled') {
      setHistory(extractArray<Tariff>(histRes.value.data));
    } else if (activeRes.status === 'fulfilled') {
      setError(getSafeErrorState(histRes.reason, 'Failed to load tariff history.'));
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadTariffs();
  }, [loadTariffs]);

  const handleCreateTariff = async () => {
    setFormError(null);
    const nums = [
      Number(baseFeeRp),
      Number(energyRateRpPerWh),
      Number(rentalRateRpPerMinute),
      Number(minBalanceRequiredRp),
      Number(plnCostRpPerKwh),
    ];
    if (!name.trim()) {
      setFormError({ message: 'Tariff name is required.' });
      return;
    }
    if (nums.some((n) => Number.isNaN(n) || n < 0 || !Number.isInteger(n))) {
      setFormError({ message: 'All Rupiah rates must be non-negative integers.' });
      return;
    }

    const minEffectiveDate = getTomorrowWibDateString();
    const chosenDate = effectiveDate || minEffectiveDate;
    if (activeTariff && chosenDate < minEffectiveDate) {
      setFormError({
        message: `Effective date must be at least tomorrow (${minEffectiveDate}) and takes effect at 00:00 WIB.`,
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await billingApi.createTariff({
        name: name.trim(),
        baseFeeRp: nums[0],
        energyRateRpPerWh: nums[1],
        rentalRateRpPerMinute: nums[2],
        minBalanceRequiredRp: nums[3],
        plnCostRpPerKwh: nums[4],
        effectiveDate: chosenDate,
      });
      setCreateOpen(false);
      setName('');
      setEffectiveDate(getTomorrowWibDateString());
      showToast(
        'success',
        `New global tariff scheduled (INCOMING, effective ${chosenDate} 00:00 WIB).`,
        res.requestId
      );
      void loadTariffs();
    } catch (err) {
      setFormError(getSafeErrorState(err, 'Failed to create tariff.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevertTariff = async () => {
    if (!revertingTariff) return;
    setRevertError(null);
    const minEffectiveDate = getTomorrowWibDateString();
    const chosenDate = revertDate || minEffectiveDate;
    if (chosenDate < minEffectiveDate) {
      setRevertError({
        message: `Effective date must be at least tomorrow (${minEffectiveDate}) and takes effect at 00:00 WIB.`,
      });
      return;
    }

    setSubmitting(true);
    try {
      const baseName = revertingTariff.name.replace(/\s*\(Reverted\)\s*$/i, '').trim();
      const res = await billingApi.createTariff({
        name: `${baseName} (Reverted)`,
        baseFeeRp: revertingTariff.baseFeeRp,
        energyRateRpPerWh: revertingTariff.energyRateRpPerWh,
        rentalRateRpPerMinute: revertingTariff.rentalRateRpPerMinute,
        minBalanceRequiredRp: revertingTariff.minBalanceRequiredRp,
        plnCostRpPerKwh: revertingTariff.plnCostRpPerKwh,
        effectiveDate: chosenDate,
      });
      setRevertingTariff(null);
      setRevertDate(getTomorrowWibDateString());
      showToast(
        'success',
        `Revert to "${baseName}" scheduled (INCOMING, effective ${chosenDate} 00:00 WIB).`,
        res.requestId
      );
      void loadTariffs();
    } catch (err) {
      setRevertError(getSafeErrorState(err, 'Failed to revert tariff.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-7">
      <PageToolbar title="Global Tariff">
        <ToolbarRefreshButton
          onClick={() => void loadTariffs()}
          loading={loading && Boolean(activeTariff)}
          ariaLabel="Refresh tariffs"
        />
        {isOwner && (
          <ToolbarPrimaryButton
            onClick={() => {
              setFormError(null);
              setEffectiveDate(getTomorrowWibDateString());
              setCreateOpen(true);
            }}
            icon={<Plus className="h-4 w-4" />}
          >
            New Global Tariff
          </ToolbarPrimaryButton>
        )}
      </PageToolbar>

      {error && (
        <ErrorBanner
          message={error.message}
          requestId={error.requestId}
          onRetry={() => void loadTariffs()}
        />
      )}

      {loading && !activeTariff ? (
        <LoadingBlock label="Loading tariff data..." />
      ) : (
        <>
          {/* Active Global Tariff */}
          <section className="cazka-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#16202C]">
                {activeTariff?.name
                  ? `${activeTariff.name} (Active Global Tariff)`
                  : 'Active Global Tariff'}
              </h3>
              {activeTariff?.effectiveFrom && (
                <span className="rounded-full bg-[#00C31D]/15 px-3 py-1 text-xs font-semibold text-[#00C31D]">
                  Effective {formatWibDateTime(activeTariff.effectiveFrom)} WIB
                </span>
              )}
            </div>

            {activeTariff ? (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {[
                  { label: 'Base Fee', value: formatRupiah(activeTariff.baseFeeRp) },
                  {
                    label: 'Rental Rate / min',
                    value: formatRupiah(activeTariff.rentalRateRpPerMinute),
                  },
                  {
                    label: 'Energy Rate / Wh',
                    value: formatRupiah(activeTariff.energyRateRpPerWh),
                  },
                  {
                    label: 'Min. Balance Req.',
                    value: formatRupiah(activeTariff.minBalanceRequiredRp),
                  },
                  {
                    label: 'PLN Cost / kWh',
                    value: formatRupiah(activeTariff.plnCostRpPerKwh),
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-[10px] border border-[#16202C]/15 bg-[#EEEEEE] p-4"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wide text-[#747474]">
                      {item.label}
                    </p>
                    <p className="mt-1.5 text-lg font-bold text-[#16202C]">{item.value}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-[#747474]">No active tariff found.</p>
            )}
          </section>

          {/* Incoming Scheduled Tariff (if any) */}
          {incomingTariff && (
            <section className="cazka-card border-[#08AED6]/40 bg-[#08AED6]/[0.05] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#08AED6]" />
                  <h3 className="text-base font-bold text-[#16202C]">
                    {incomingTariff.name} (Incoming Global Tariff)
                  </h3>
                </div>
                <span className="rounded-full bg-[#08AED6]/15 px-3 py-1 text-xs font-semibold text-[#0682A0]">
                  INCOMING · Effective {formatWibDateTime(incomingTariff.effectiveFrom)} WIB
                </span>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {[
                  { label: 'Base Fee', value: formatRupiah(incomingTariff.baseFeeRp) },
                  {
                    label: 'Rental Rate / min',
                    value: formatRupiah(incomingTariff.rentalRateRpPerMinute),
                  },
                  {
                    label: 'Energy Rate / Wh',
                    value: formatRupiah(incomingTariff.energyRateRpPerWh),
                  },
                  {
                    label: 'Min. Balance Req.',
                    value: formatRupiah(incomingTariff.minBalanceRequiredRp),
                  },
                  {
                    label: 'PLN Cost / kWh',
                    value: formatRupiah(incomingTariff.plnCostRpPerKwh),
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-[10px] border border-[#08AED6]/25 bg-white/80 p-4"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wide text-[#747474]">
                      {item.label}
                    </p>
                    <p className="mt-1.5 text-lg font-bold text-[#16202C]">{item.value}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Tariff History Table */}
          <section className="space-y-4">
            <h3 className="text-[18px] font-semibold text-[#16202C]">Tariff History</h3>
            <div className="cazka-table-wrap pt-1">
              <table className="cazka-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Base Fee</th>
                    <th>Rental / Min</th>
                    <th>Energy / Wh</th>
                    <th>Min Balance</th>
                    <th>PLN / kWh</th>
                    <th>Effective From (WIB)</th>
                  </tr>
                </thead>
                <tbody>
                  {orderedHistory.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#747474]">
                        No tariff history records.
                      </td>
                    </tr>
                  ) : (
                    orderedHistory.map((t) => {
                      const isCurrent =
                        (activeTariff?.id && activeTariff.id === t.id) ||
                        (!activeTariff?.id && resolveTariffStatus(t, activeTariff?.id) === 'ACTIVE');
                      const isIncoming = !isCurrent && Boolean(latestIncomingId && t.id === latestIncomingId);
                      const canRevert = isOwner && !isCurrent && !isIncoming;
                      return (
                        <tr
                          key={t.id}
                          onClick={() => {
                            if (!canRevert) return;
                            setRevertError(null);
                            setRevertDate(getTomorrowWibDateString());
                            setRevertingTariff(t);
                          }}
                          title={
                            isCurrent
                              ? 'Currently active tariff'
                              : isIncoming
                                ? 'Scheduled incoming tariff (takes effect at 00:00 WIB)'
                                : canRevert
                                  ? 'Click to schedule revert to this tariff (takes effect 00:00 WIB next day)'
                                  : undefined
                          }
                          className={
                            isCurrent
                              ? 'bg-[#00C31D]/12 hover:!bg-[#00C31D]/15'
                              : isIncoming
                                ? 'bg-[#08AED6]/12 hover:!bg-[#08AED6]/15'
                                : canRevert
                                  ? 'cursor-pointer'
                                  : ''
                          }
                        >
                          <td className="font-semibold text-[#FF6B00]">
                            <span>{t.name}</span>
                            {isCurrent && (
                              <span className="ml-2 rounded-full bg-[#00C31D]/20 px-2 py-0.5 text-[10px] font-bold text-[#009917]">
                                CURRENT
                              </span>
                            )}
                            {isIncoming && (
                              <span className="ml-2 rounded-full bg-[#08AED6]/20 px-2 py-0.5 text-[10px] font-bold text-[#0682A0]">
                                INCOMING
                              </span>
                            )}
                          </td>
                          <td>{formatRupiah(t.baseFeeRp)}</td>
                          <td>{formatRupiah(t.rentalRateRpPerMinute)}</td>
                          <td>{formatRupiah(t.energyRateRpPerWh)}</td>
                          <td>{formatRupiah(t.minBalanceRequiredRp)}</td>
                          <td>{formatRupiah(t.plnCostRpPerKwh)}</td>
                          <td>{formatWibDateTime(t.effectiveFrom)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Owner-only Create Tariff Modal with explicit confirmation */}
      <ConfirmModal
        open={createOpen}
        title="Schedule New Global Tariff"
        description="Every tariff change takes effect at 00:00 Asia/Jakarta on the next day (or selected future date) with status INCOMING. Today's active tariff and ongoing sessions remain unaffected."
        confirmLabel="Confirm & Schedule Tariff"
        loading={submitting}
        onConfirm={() => void handleCreateTariff()}
        onCancel={() => setCreateOpen(false)}
      >
        <div className="space-y-3">
          {formError && (
            <InlineErrorAlert message={formError.message} requestId={formError.requestId} />
          )}
          <div>
            <label className="block text-xs font-bold text-[#16202C]">Tariff Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Standard Tariff 2026"
              className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#16202C]">Base Fee (Rp)</label>
              <input
                type="number"
                min={0}
                step={1}
                value={baseFeeRp}
                onChange={(e) => setBaseFeeRp(e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#16202C]">Rental / Min (Rp)</label>
              <input
                type="number"
                min={0}
                step={1}
                value={rentalRateRpPerMinute}
                onChange={(e) => setRentalRateRpPerMinute(e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#16202C]">Energy / Wh (Rp)</label>
              <input
                type="number"
                min={0}
                step={1}
                value={energyRateRpPerWh}
                onChange={(e) => setEnergyRateRpPerWh(e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#16202C]">Min Balance (Rp)</label>
              <input
                type="number"
                min={0}
                step={1}
                value={minBalanceRequiredRp}
                onChange={(e) => setMinBalanceRequiredRp(e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#16202C]">PLN Cost / kWh (Rp)</label>
              <input
                type="number"
                min={0}
                step={1}
                value={plnCostRpPerKwh}
                onChange={(e) => setPlnCostRpPerKwh(e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#16202C]">
                Effective Date (00:00 WIB{activeTariff ? ', min. tomorrow' : ', today or later'})
              </label>
              <input
                type="date"
                min={
                  activeTariff
                    ? tomorrowWib
                    : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(
                        new Date()
                      )
                }
                required
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
              />
            </div>
          </div>
        </div>
      </ConfirmModal>
      {/* Revert Tariff Confirmation Modal */}
      <ConfirmModal
        open={Boolean(revertingTariff)}
        title={`Schedule Revert to "${revertingTariff?.name ?? ''}"`}
        description="This schedules a new global tariff version using the exact rates from this historical entry. It will be marked INCOMING and take effect at 00:00 Asia/Jakarta on the selected date (minimum tomorrow)."
        confirmLabel="Confirm & Schedule Revert"
        loading={submitting}
        onConfirm={() => void handleRevertTariff()}
        onCancel={() => setRevertingTariff(null)}
      >
        {revertingTariff && (
          <div className="space-y-3">
            {revertError && (
              <InlineErrorAlert
                message={revertError.message}
                requestId={revertError.requestId}
              />
            )}
            <div>
              <label className="block text-xs font-bold text-[#16202C]">
                Effective Date (00:00 WIB, min. tomorrow)
              </label>
              <input
                type="date"
                min={tomorrowWib}
                required
                value={revertDate}
                onChange={(e) => setRevertDate(e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[#747474] bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <dl className="grid grid-cols-2 gap-y-2 rounded-[10px] bg-[#F4F5F7] p-3.5 text-xs">
              <dt className="font-semibold text-[#747474]">Base Fee</dt>
              <dd className="text-right font-bold text-[#16202C]">
                {formatRupiah(revertingTariff.baseFeeRp)}
              </dd>
              <dt className="font-semibold text-[#747474]">Rental / Min</dt>
              <dd className="text-right font-bold text-[#16202C]">
                {formatRupiah(revertingTariff.rentalRateRpPerMinute)}
              </dd>
              <dt className="font-semibold text-[#747474]">Energy / Wh</dt>
              <dd className="text-right font-bold text-[#16202C]">
                {formatRupiah(revertingTariff.energyRateRpPerWh)}
              </dd>
              <dt className="font-semibold text-[#747474]">Min Balance</dt>
              <dd className="text-right font-bold text-[#16202C]">
                {formatRupiah(revertingTariff.minBalanceRequiredRp)}
              </dd>
              <dt className="font-semibold text-[#747474]">PLN / kWh</dt>
              <dd className="text-right font-bold text-[#16202C]">
                {formatRupiah(revertingTariff.plnCostRpPerKwh)}
              </dd>
            </dl>
          </div>
        )}
      </ConfirmModal>
    </div>
  );
};
