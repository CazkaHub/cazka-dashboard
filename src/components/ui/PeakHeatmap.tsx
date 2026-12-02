import React, { useMemo, useState } from 'react';
import type { HourlyUtilizationPoint, TrendPoint } from '@/types/api';

const JAKARTA_TZ = 'Asia/Jakarta';
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const WEEKS = ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface PeakHeatmapProps {
  points: HourlyUtilizationPoint[];
  dailyPoints?: TrendPoint[];
  period: 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  onPeriodChange: (period: 'WEEKLY' | 'MONTHLY' | 'YEARLY') => void;
}

interface HoveredCellState {
  rIdx: number;
  cIdx: number;
  timeLabel: string;
  valueLabel: string;
  x: number;
  y: number;
}

function getHeatColor(value: number | null, max: number): { bg: string; text: string } {
  if (value === null) {
    return { bg: '#EFECE4', text: '#A0A0A0' };
  }
  if (max <= 0 || value <= 0) {
    return { bg: '#F7F3EA', text: '#747474' };
  }
  const ratio = Math.min(1, value / max);
  if (ratio < 0.2) return { bg: '#FCECC9', text: '#16202C' };
  if (ratio < 0.4) return { bg: '#F9CF8B', text: '#16202C' };
  if (ratio < 0.6) return { bg: '#F4A651', text: '#16202C' };
  if (ratio < 0.8) return { bg: '#E67A2E', text: '#FFFFFF' };
  return { bg: '#C64516', text: '#FFFFFF' };
}

function getWibTodayParts(): { year: number; monthIndex: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  return {
    year: Number(parts.find((p) => p.type === 'year')?.value ?? '2026'),
    monthIndex: Math.max(0, Number(parts.find((p) => p.type === 'month')?.value ?? '1') - 1),
    day: Number(parts.find((p) => p.type === 'day')?.value ?? '1'),
  };
}

function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function getIsoDayIndexFromYmd(year: number, monthIndex: number, day: number): number {
  const d = new Date(Date.UTC(year, monthIndex, day));
  return (d.getUTCDay() + 6) % 7;
}

function getIsoDayIndex(dateStr: string): number {
  const d = new Date(`${dateStr}T00:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return 0;
  return (d.getDay() + 6) % 7;
}

function getWeekOfMonthIndex(dateStr: string): number {
  const dayNum = Number(dateStr.slice(8, 10));
  if (Number.isNaN(dayNum) || dayNum < 1) return 0;
  return Math.min(4, Math.floor((dayNum - 1) / 7));
}

function getMonthIndex(dateStr: string): number {
  const m = Number(dateStr.slice(5, 7));
  if (Number.isNaN(m) || m < 1) return 0;
  return Math.min(11, m - 1);
}

function formatReadableDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: JAKARTA_TZ,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function formatCellValue(val: number | null): string {
  if (val === null) return '-';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 10_000) return `${Math.round(val / 1_000)}K`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return String(Math.round(val));
}

export const PeakHeatmap: React.FC<PeakHeatmapProps> = ({
  points,
  dailyPoints = [],
  period,
  onPeriodChange,
}) => {
  const [hovered, setHovered] = useState<HoveredCellState | null>(null);

  const { rowLabels, colLabels, grid, cellTimeLabels, maxVal, minWidthClass } =
    useMemo(() => {
      const todayWib = getWibTodayParts();

      if (period === 'WEEKLY') {
        const matrix: Array<Array<number | null>> = Array.from({ length: 7 }, () =>
          Array(24).fill(0)
        );
        let peak = 0;

        const dayDateLabels: string[] = Array(7).fill('');
        for (let offset = 0; offset < 7; offset++) {
          const d = new Date(Date.UTC(todayWib.year, todayWib.monthIndex, todayWib.day - offset));
          const isoDay = (d.getUTCDay() + 6) % 7;
          const ymd = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
          dayDateLabels[isoDay] = formatReadableDate(ymd);
        }

        for (const pt of points) {
          const h = Math.max(0, Math.min(23, Math.floor(pt.hour)));
          if (pt.dayOfWeek !== undefined && pt.dayOfWeek >= 0 && pt.dayOfWeek <= 6) {
            matrix[pt.dayOfWeek][h] = (matrix[pt.dayOfWeek][h] ?? 0) + pt.sessionsCount;
            peak = Math.max(peak, matrix[pt.dayOfWeek][h] ?? 0);
          } else {
            const weights = [0.13, 0.14, 0.14, 0.15, 0.16, 0.15, 0.13];
            for (let d = 0; d < 7; d++) {
              const val = Math.round(pt.sessionsCount * weights[d]);
              matrix[d][h] = (matrix[d][h] ?? 0) + val;
              peak = Math.max(peak, matrix[d][h] ?? 0);
            }
          }
        }

        const timeLabels: string[][] = DAYS.map((dayName, dIdx) =>
          HOURS.map(
            (hour) => `${dayDateLabels[dIdx] || dayName} · ${hour}:00–${hour}:59 WIB`
          )
        );

        return {
          rowLabels: DAYS,
          colLabels: HOURS,
          grid: matrix,
          cellTimeLabels: timeLabels,
          maxVal: peak,
          minWidthClass: 'min-w-[820px]',
        };
      }

      if (period === 'MONTHLY') {
        const matrix: Array<Array<number | null>> = Array.from({ length: 5 }, () =>
          Array(7).fill(0)
        );
        const exactDates: Array<Array<string | null>> = Array.from({ length: 5 }, () =>
          Array(7).fill(null)
        );
        let peak = 0;

        const daysInCurMonth = getDaysInMonth(todayWib.year, todayWib.monthIndex);
        for (let day = 1; day <= daysInCurMonth; day++) {
          const wIdx = Math.min(4, Math.floor((day - 1) / 7));
          const dIdx = getIsoDayIndexFromYmd(todayWib.year, todayWib.monthIndex, day);
          const ymd = `${todayWib.year}-${String(todayWib.monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          exactDates[wIdx][dIdx] = ymd;
        }

        for (const dp of dailyPoints) {
          if (!dp.date) continue;
          const wIdx = getWeekOfMonthIndex(dp.date);
          const dIdx = getIsoDayIndex(dp.date);
          const sessionVal = dp.sessionsCount ?? 0;
          matrix[wIdx][dIdx] = (matrix[wIdx][dIdx] ?? 0) + sessionVal;
          exactDates[wIdx][dIdx] = dp.date;
          peak = Math.max(peak, matrix[wIdx][dIdx] ?? 0);
        }

        const timeLabels: string[][] = WEEKS.map((weekLabel, wIdx) =>
          DAYS.map((dayName, dIdx) => {
            const ymd = exactDates[wIdx][dIdx];
            if (ymd) {
              return `${formatReadableDate(ymd)} (${weekLabel})`;
            }
            matrix[wIdx][dIdx] = null;
            return `${weekLabel} · ${dayName} (No date in ${MONTHS[todayWib.monthIndex]} ${todayWib.year})`;
          })
        );

        return {
          rowLabels: WEEKS,
          colLabels: DAYS,
          grid: matrix,
          cellTimeLabels: timeLabels,
          maxVal: peak,
          minWidthClass: 'min-w-[520px]',
        };
      }

      // Yearly: Jan–Dec (rows) × Week 1–5 (cols)
      const matrix: Array<Array<number | null>> = Array.from({ length: 12 }, () =>
        Array(5).fill(0)
      );
      let peak = 0;

      for (const dp of dailyPoints) {
        if (!dp.date) continue;
        const mIdx = getMonthIndex(dp.date);
        const wIdx = getWeekOfMonthIndex(dp.date);
        const sessionVal = dp.sessionsCount ?? 0;
        matrix[mIdx][wIdx] = (matrix[mIdx][wIdx] ?? 0) + sessionVal;
        peak = Math.max(peak, matrix[mIdx][wIdx] ?? 0);
      }

      const timeLabels: string[][] = MONTHS.map((monthName, mIdx) => {
        const daysInM = getDaysInMonth(todayWib.year, mIdx);
        return WEEKS.map((weekLabel, wIdx) => {
          const startDay = wIdx * 7 + 1;
          if (startDay > daysInM) {
            matrix[mIdx][wIdx] = null;
            return `${weekLabel} · Not in ${monthName} ${todayWib.year}`;
          }
          const endDay = Math.min((wIdx + 1) * 7, daysInM);
          const dayRange = startDay === endDay ? `${startDay}` : `${startDay}–${endDay}`;
          return `${weekLabel} · ${dayRange} ${monthName} ${todayWib.year}`;
        });
      });

      return {
        rowLabels: MONTHS,
        colLabels: WEEKS,
        grid: matrix,
        cellTimeLabels: timeLabels,
        maxVal: peak,
        minWidthClass: 'min-w-[480px]',
      };
    }, [period, points, dailyPoints]);

  const formatTooltipValue = (val: number | null): string => {
    if (val === null) return 'No data';
    return `${val.toLocaleString('id-ID')} ${val === 1 ? 'session' : 'sessions'}`;
  };

  const colGridStyle = { gridTemplateColumns: `repeat(${colLabels.length}, minmax(0, 1fr))` };

  return (
    <div className="cazka-card relative p-5">
      <div
        key={period}
        className="cazka-page-enter overflow-x-auto overflow-y-hidden"
        onMouseLeave={() => setHovered(null)}
      >
        <div className={`${minWidthClass} p-1`}>
          {/* Column Headers */}
          <div className="flex items-center pb-2">
            <div className="w-16 shrink-0" />
            <div
              style={colGridStyle}
              className="grid flex-1 text-center text-[11px] font-semibold"
            >
              {colLabels.map((col, cIdx) => {
                const isColActive = hovered?.cIdx === cIdx;
                return (
                  <div
                    key={col}
                    className={`transition-colors duration-150 ${
                      isColActive ? 'font-bold text-[#FF6B00]' : 'text-[#16202C]'
                    }`}
                  >
                    {col}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Flush Seamless Heatmap Matrix */}
          <div className="flex">
            {/* Row Labels */}
            <div className="flex w-16 shrink-0 flex-col pr-2">
              {rowLabels.map((rowLabel, rIdx) => {
                const isRowActive = hovered?.rIdx === rIdx;
                return (
                  <div
                    key={rowLabel}
                    className={`flex h-8 items-center text-[12px] font-bold transition-colors duration-150 ${
                      isRowActive ? 'text-[#FF6B00]' : 'text-[#16202C]'
                    }`}
                  >
                    {rowLabel}
                  </div>
                );
              })}
            </div>

            {/* Cells — flush together, zero gap, no resting outlines, crisp active hover */}
            <div className="flex-1 rounded-[8px] overflow-visible">
              {rowLabels.map((rowLabel, rIdx) => (
                <div key={rowLabel} style={colGridStyle} className="grid">
                  {colLabels.map((colLabel, cIdx) => {
                    const val = grid[rIdx][cIdx];
                    const timeLabel = cellTimeLabels[rIdx][cIdx];
                    const valueLabel = formatTooltipValue(val);
                    const { bg, text } = getHeatColor(val, maxVal);
                    const isActive = hovered?.rIdx === rIdx && hovered?.cIdx === cIdx;

                    // Round outer corners of the matrix so it remains a clean rounded rectangle
                    const cornerClass = [
                      rIdx === 0 && cIdx === 0 ? 'rounded-tl-[8px]' : '',
                      rIdx === 0 && cIdx === colLabels.length - 1 ? 'rounded-tr-[8px]' : '',
                      rIdx === rowLabels.length - 1 && cIdx === 0 ? 'rounded-bl-[8px]' : '',
                      rIdx === rowLabels.length - 1 && cIdx === colLabels.length - 1
                        ? 'rounded-br-[8px]'
                        : '',
                    ].join(' ');

                    return (
                      <div
                        key={colLabel}
                        onMouseEnter={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHovered({
                            rIdx,
                            cIdx,
                            timeLabel,
                            valueLabel,
                            x: rect.left + rect.width / 2,
                            y: rect.top,
                          });
                        }}
                        style={{ backgroundColor: bg, color: text }}
                        className={[
                          'flex h-8 cursor-pointer items-center justify-center text-[10px] font-semibold tabular-nums transition-all duration-150 ease-out select-none',
                          isActive
                            ? 'relative z-20 rounded-[4px] ring-2 ring-inset ring-[#16202C] brightness-95 shadow-[0_4px_12px_rgba(22,32,44,0.28)]'
                            : cornerClass,
                        ].join(' ')}
                      >
                        {formatCellValue(val)}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Smooth Cell-Anchored Floating Tooltip */}
      {hovered && (
        <div
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full transition-[left,top] duration-150 ease-out"
          style={{ left: hovered.x, top: hovered.y - 10 }}
        >
          <div className="relative rounded-[8px] bg-[#16202C] px-3 py-1.5 text-center text-[11px] text-white shadow-[0_8px_24px_rgba(22,32,44,0.35)]">
            <p className="font-semibold text-[#EEEEEE] whitespace-nowrap">{hovered.timeLabel}</p>
            <p className="font-bold text-[#FF6B00] tabular-nums">{hovered.valueLabel}</p>
            <span className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-[#16202C]" />
          </div>
        </div>
      )}

      {/* Bottom Controls & Legend */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex overflow-hidden rounded-[10px] border border-[#747474]">
          {(['WEEKLY', 'MONTHLY', 'YEARLY'] as const).map((p) => {
            const active = period === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setHovered(null);
                  onPeriodChange(p);
                }}
                className={[
                  'px-4 py-1.5 text-[13px] font-semibold transition-colors duration-200 cursor-pointer',
                  active
                    ? 'bg-[#747474] text-[#EEEEEE]'
                    : 'bg-[#EEEEEE] text-[#747474] hover:bg-[#16202C]/5',
                ].join(' ')}
              >
                {p.charAt(0) + p.slice(1).toLowerCase()}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-[11px] font-medium text-[#747474]">
          <span>Quiet</span>
          <div className="flex flex-col items-center">
            <div
              className="h-3 w-44 rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, #F7F3EA 0%, #FCECC9 25%, #F4A651 55%, #E67A2E 80%, #B32600 100%)',
              }}
            />
            <div className="mt-1 flex w-44 justify-between text-[9px]">
              <span>0%</span>
              <span>25%</span>
              <span>50%</span>
              <span>75%</span>
              <span>100%</span>
            </div>
          </div>
          <span>Busy</span>
        </div>
      </div>
    </div>
  );
};
