import React, { useMemo, useState } from 'react';

export interface ChartDataPoint {
  label: string;
  value: number | null;
  secondaryLabel?: string;
}

interface AreaLineChartProps {
  data: ChartDataPoint[];
  unit?: string;
  height?: number;
  emptyMessage?: string;
  formatValue?: (val: number) => string;
}

function computeNiceScale(rawMax: number): { maxVal: number; ticks: number[] } {
  if (rawMax <= 0) {
    return { maxVal: 10, ticks: [0, 2, 4, 6, 8, 10] };
  }
  const targetSteps = 5;
  const roughStep = (rawMax * 1.1) / targetSteps;
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const normalized = roughStep / magnitude;

  let niceNormalized: number;
  if (normalized <= 1) niceNormalized = 1;
  else if (normalized <= 2) niceNormalized = 2;
  else if (normalized <= 2.5) niceNormalized = 2.5;
  else if (normalized <= 5) niceNormalized = 5;
  else niceNormalized = 10;

  const step = niceNormalized * magnitude;
  const maxVal = Math.ceil(rawMax / step) * step;
  const stepsCount = Math.max(1, Math.round(maxVal / step));
  const ticks = Array.from({ length: stepsCount + 1 }, (_, i) =>
    Number((step * i).toFixed(4))
  );
  return { maxVal, ticks };
}

function formatYAxisTick(val: number): string {
  if (val === 0) return '0';
  if (Math.abs(val) >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (Math.abs(val) >= 1_000) {
    const k = val / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(2)));
}

export const AreaLineChart: React.FC<AreaLineChartProps> = ({
  data,
  unit = '',
  height = 280,
  emptyMessage = 'No data available for the selected range.',
  formatValue,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 980;
  const padLeft = 56;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { maxVal, yTicks, segments, coords } = useMemo(() => {
    const validVals = data
      .map((d) => d.value)
      .filter((v): v is number => v !== null && !Number.isNaN(v));
    const rawMax = validVals.length > 0 ? Math.max(...validVals) : 10;
    const { maxVal: niceMax, ticks } = computeNiceScale(rawMax);

    const count = Math.max(1, data.length - 1);
    const pts = data.map((d, idx) => {
      const x = padLeft + (data.length === 1 ? plotW / 2 : (idx / count) * plotW);
      const y =
        d.value === null || Number.isNaN(d.value)
          ? null
          : padTop + plotH - (Math.max(0, d.value) / niceMax) * plotH;
      return { x, y, point: d, idx };
    });

    // Preserve gaps when value is null (important for telemetry power curves)
    const segs: Array<typeof pts> = [];
    let current: typeof pts = [];
    for (const p of pts) {
      if (p.y === null) {
        if (current.length > 0) {
          segs.push(current);
          current = [];
        }
      } else {
        current.push(p);
      }
    }
    if (current.length > 0) {
      segs.push(current);
    }

    return { maxVal: niceMax, yTicks: ticks, segments: segs, coords: pts };
  }, [data, plotH, plotW]);

  if (data.length === 0 || data.every((d) => d.value === null)) {
    return (
      <div className="cazka-card flex h-[240px] items-center justify-center px-6 text-center text-sm font-medium text-[#747474]">
        {emptyMessage}
      </div>
    );
  }

  const labelStep = Math.max(1, Math.ceil(data.length / 16));
  const hovered = hoveredIdx !== null ? coords[hoveredIdx] : null;
  const chartKey = `${unit}-${data.length}-${data[0]?.value ?? 'n'}-${data[data.length - 1]?.value ?? 'n'}`;

  return (
    <div className="cazka-card relative w-full overflow-x-auto p-4">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full min-w-[620px]"
        role="img"
        aria-label="Trend area chart"
      >
        <defs>
          <linearGradient id="cazkaBlueArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#08AED6" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#08AED6" stopOpacity="0.16" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines & Y labels */}
        {yTicks.map((tick) => {
          const y = padTop + plotH - (tick / maxVal) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#16202C"
                strokeOpacity="0.1"
                strokeWidth="1"
              />
              <text
                x={padLeft - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#16202C"
                fontWeight="500"
              >
                {formatYAxisTick(tick)}
              </text>
            </g>
          );
        })}

        {/* Vertical gridlines & X labels */}
        {coords.map((pt, i) => (
          <g key={`${pt.point.label}-${i}`}>
            <line
              x1={pt.x}
              y1={padTop}
              x2={pt.x}
              y2={padTop + plotH}
              stroke="#16202C"
              strokeOpacity="0.07"
              strokeWidth="1"
            />
            {(i % labelStep === 0 || i === coords.length - 1) && (
              <text
                x={pt.x}
                y={height - 8}
                textAnchor="middle"
                fontSize="11"
                fill="#16202C"
                fontWeight="500"
              >
                {pt.point.label}
              </text>
            )}
          </g>
        ))}

        {/* Area & Line segments (gap-preserving, smooth reveal animation) */}
        <g key={chartKey} className="cazka-chart-reveal">
          {segments.map((seg, segIndex) => {
            const linePath = seg
              .map(
                (p, idx) =>
                  `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${(p.y as number).toFixed(1)}`
              )
              .join(' ');
            const baseLineY = padTop + plotH;
            const areaPath =
              seg.length > 1
                ? `${linePath} L ${seg[seg.length - 1].x.toFixed(1)} ${baseLineY} L ${seg[0].x.toFixed(1)} ${baseLineY} Z`
                : '';

            return (
              <g key={segIndex}>
                {areaPath && <path d={areaPath} fill="url(#cazkaBlueArea)" />}
                {seg.length > 1 ? (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#08AED6"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                ) : (
                  <circle cx={seg[0].x} cy={seg[0].y as number} r="4" fill="#08AED6" />
                )}
              </g>
            );
          })}
        </g>

        {/* Interactive hover zones */}
        {coords.map((pt) => {
          if (pt.y === null) return null;
          const colWidth = plotW / Math.max(1, data.length);
          return (
            <g key={`hit-${pt.idx}`}>
              <rect
                x={Math.max(padLeft, pt.x - colWidth / 2)}
                y={padTop}
                width={Math.max(12, colWidth)}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredIdx(pt.idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
              {hoveredIdx === pt.idx && (
                <>
                  <line
                    x1={pt.x}
                    y1={padTop}
                    x2={pt.x}
                    y2={padTop + plotH}
                    stroke="#FF6B00"
                    strokeDasharray="3 3"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="5"
                    fill="#FF6B00"
                    stroke="#EEEEEE"
                    strokeWidth="2"
                  />
                </>
              )}
            </g>
          );
        })}
      </svg>

      {hovered && hovered.point.value !== null && (
        <div className="pointer-events-none absolute right-6 top-4 rounded-lg bg-[#16202C] px-3 py-2 text-xs text-[#EEEEEE] shadow-lg">
          <p className="font-semibold text-[#FF6B00]">
            {hovered.point.secondaryLabel || hovered.point.label}
          </p>
          <p className="mt-0.5 font-semibold">
            {formatValue
              ? formatValue(hovered.point.value)
              : `${hovered.point.value}${unit ? ` ${unit}` : ''}`}
          </p>
        </div>
      )}
    </div>
  );
};
