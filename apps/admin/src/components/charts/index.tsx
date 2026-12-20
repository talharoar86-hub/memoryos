'use client';

import { useEffect, useMemo, useState } from 'react';
import { fmtNumber } from '@/lib/format';

/* ── Area chart ────────────────────────────────────────── */

export type ChartSeries = {
  name: string;
  color: string;
  values: number[];
};

function niceMax(value: number): number {
  if (value <= 0) return 10;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function smoothPath(points: Array<[number, number]>): string {
  if (points.length < 2) return '';
  let path = `M${points[0][0]},${points[0][1]}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const [x0, y0] = points[index - 1] ?? points[index];
    const [x1, y1] = points[index];
    const [x2, y2] = points[index + 1];
    const [x3, y3] = points[index + 2] ?? points[index + 1];
    const cp1x = x1 + (x2 - x0) / 6;
    const cp1y = y1 + (y2 - y0) / 6;
    const cp2x = x2 - (x3 - x1) / 6;
    const cp2y = y2 - (y3 - y1) / 6;
    path += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  return path;
}

export function AreaChart({
  labels,
  series,
  height = 230,
  formatValue = fmtNumber,
  yTicks = 4,
  compactX = 6,
}: {
  labels: string[];
  series: ChartSeries[];
  height?: number;
  formatValue?: (value: number) => string;
  yTicks?: number;
  compactX?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);

  const width = 760;
  const padding = { left: 46, right: 12, top: 14, bottom: 28 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const max = useMemo(() => {
    const raw = Math.max(...series.flatMap((entry) => entry.values), 1);
    return niceMax(raw);
  }, [series]);

  const xFor = (index: number) => padding.left + (index / (labels.length - 1 || 1)) * innerWidth;
  const yFor = (value: number) => padding.top + innerHeight - (value / max) * innerHeight;

  const ticks = Array.from({ length: yTicks + 1 }, (_, index) => {
    const value = (max / yTicks) * index;
    return { value, y: yFor(value) };
  });

  const labelStep = Math.max(1, Math.ceil(labels.length / compactX));

  return (
    <div className="chart-wrap">
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${series.map((entry) => entry.name).join(', ')} over time`}
      >
        <defs>
          {series.map((entry) => (
            <linearGradient id={`area-${entry.name.replace(/\s+/g, '-')}`} key={entry.name} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={entry.color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={entry.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>

        {ticks.map((tick) => (
          <g key={tick.value}>
            <line
              className="chart-grid-line"
              x1={padding.left}
              x2={width - padding.right}
              y1={tick.y}
              y2={tick.y}
            />
            <text className="chart-axis-label" x={padding.left - 9} y={tick.y + 3.5} textAnchor="end">
              {formatValue(tick.value)}
            </text>
          </g>
        ))}

        {labels.map((label, index) => {
          if (index % labelStep !== 0 && index !== labels.length - 1) return null;
          return (
            <text
              className="chart-axis-label"
              key={label + index}
              x={xFor(index)}
              y={height - 8}
              textAnchor={index === labels.length - 1 ? 'end' : 'middle'}
            >
              {label}
            </text>
          );
        })}

        {series.map((entry) => {
          const points = entry.values.map((value, index) => [xFor(index), yFor(value)] as [number, number]);
          const line = smoothPath(points);
          const area = `${line} L${xFor(entry.values.length - 1)},${padding.top + innerHeight} L${xFor(0)},${padding.top + innerHeight} Z`;
          return (
            <g key={entry.name}>
              <path d={area} fill={`url(#area-${entry.name.replace(/\s+/g, '-')})`} className="chart-area" />
              <path
                d={line}
                className="chart-line chart-line-unit"
                stroke={entry.color}
                style={{ animationDelay: `${series.indexOf(entry) * 90}ms` }}
              />
            </g>
          );
        })}

        {hover !== null ? (
          <g>
            <line
              x1={xFor(hover)}
              x2={xFor(hover)}
              y1={padding.top}
              y2={padding.top + innerHeight}
              stroke="#b9a7b2"
              strokeWidth={1}
              strokeDasharray="3 4"
            />
            {series.map((entry) => (
              <circle
                key={entry.name}
                cx={xFor(hover)}
                cy={yFor(entry.values[hover])}
                r={4}
                className="chart-hover-dot"
                stroke={entry.color}
              />
            ))}
          </g>
        ) : null}

        {labels.map((label, index) => (
          <rect
            key={`hit-${label}-${index}`}
            x={xFor(index) - innerWidth / labels.length / 2}
            y={padding.top}
            width={innerWidth / labels.length}
            height={innerHeight}
            fill="transparent"
            onMouseEnter={() => setHover(index)}
            onMouseLeave={() => setHover(null)}
          />
        ))}
      </svg>

      {hover !== null ? (
        <div
          className="chart-tip"
          style={{ left: `${(xFor(hover) / width) * 100}%`, top: `${(padding.top / height) * 100}%` }}
        >
          <strong>{labels[hover]}</strong>
          {series.map((entry) => (
            <span key={entry.name}>
              {entry.name}: {formatValue(entry.values[hover])}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ── Bars ──────────────────────────────────────────────── */

export function Bars({
  labels,
  values,
  formatValue = fmtNumber,
  highlightIndex,
}: {
  labels: string[];
  values: number[];
  formatValue?: (value: number) => string;
  highlightIndex?: number;
}) {
  const max = Math.max(...values, 1);
  return (
    <div>
      <div className="bars">
        {values.map((value, index) => {
          const pct = Math.max(4, (value / max) * 100);
          return (
            <div className="bar-col" key={`${labels[index]}-${index}`} title={`${labels[index]}: ${formatValue(value)}`}>
              <div className="bar-track">
                <div
                  className={`bar-fill${highlightIndex === index ? ' is-primary' : ''}`}
                  style={{ height: `${pct}%`, animationDelay: `${index * 45}ms` }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="bar-labels">
        {labels.map((label, index) => (
          <span className="bar-label" key={`${label}-${index}`}>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ── Donut ─────────────────────────────────────────────── */

export function Donut({
  data,
  centerLabel,
  centerValue,
  size = 140,
  thickness = 15,
}: {
  data: Array<{ label: string; value: number; color: string }>;
  centerLabel: string;
  centerValue: string;
  size?: number;
  thickness?: number;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 90);
    return () => window.clearTimeout(timer);
  }, []);

  const total = data.reduce((sum, item) => sum + item.value, 0) || 1;
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="donut-wrap">
      <div className="donut" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={centerLabel}>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#f3efec" strokeWidth={thickness} />
          {data.map((item) => {
            const length = (item.value / total) * circumference;
            const dash = mounted ? `${Math.max(length - 2.5, 0.5)} ${circumference - Math.max(length - 2.5, 0.5)}` : `0 ${circumference}`;
            const rotation = (offset / circumference) * 360 - 90;
            offset += length;
            return (
              <circle
                key={item.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth={thickness}
                strokeDasharray={dash}
                strokeLinecap="round"
                transform={`rotate(${rotation} ${size / 2} ${size / 2})`}
                style={{ transition: 'stroke-dasharray 0.9s cubic-bezier(0.16, 1, 0.3, 1)' }}
              />
            );
          })}
        </svg>
        <div className="donut-center">
          <strong>{centerValue}</strong>
          <span>{centerLabel}</span>
        </div>
      </div>
      <div className="donut-legend">
        {data.map((item) => (
          <div className="donut-legend-row" key={item.label}>
            <span className="legend-dot" style={{ background: item.color }} />
            <span className="donut-legend-label">{item.label}</span>
            <strong>{Math.round((item.value / total) * 100)}%</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Heatmap ───────────────────────────────────────────── */

function seededLevel(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return Math.abs(value - Math.floor(value));
}

export function Heatmap({ weeks = 26 }: { weeks?: number }) {
  const cells = Array.from({ length: weeks * 7 }, (_, index) => {
    const random = seededLevel(index + 3);
    if (random < 0.28) return 0;
    if (random < 0.48) return 1;
    if (random < 0.66) return 2;
    if (random < 0.82) return 3;
    if (random < 0.93) return 4;
    return 5;
  });

  return (
    <div>
      <div className="heatmap" style={{ gridTemplateColumns: `repeat(${weeks}, 1fr)` }}>
        {cells.map((level, index) => (
          <span
            key={index}
            className={`heat-cell heat-l${level}`}
            title={`Day ${index + 1}: ${level * 14 + 2} imports`}
          />
        ))}
      </div>
      <div className="heat-scale">
        <span>Less</span>
        {[0, 1, 2, 3, 4, 5].map((level) => (
          <span className={`heat-cell heat-l${level}`} key={level} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}

/* ── Funnel ────────────────────────────────────────────── */

export function Funnel({ rows }: { rows: Array<{ label: string; value: number; tone?: 'primary' | 'rose' }> }) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <div className="funnel">
      {rows.map((row, index) => (
        <div className="funnel-row" key={row.label}>
          <span className="funnel-label">{row.label}</span>
          <span className="funnel-track">
            <span
              className={`funnel-fill${row.tone === 'primary' ? ' is-primary' : ''}`}
              style={{ width: `${Math.max(3, (row.value / max) * 100)}%`, animationDelay: `${index * 60}ms` }}
            />
          </span>
          <span className="funnel-val">{fmtNumber(row.value)}</span>
        </div>
      ))}
    </div>
  );
}
