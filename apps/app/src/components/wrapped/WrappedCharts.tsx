'use client';

import { useReducedMotion } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface MonthPoint {
  month: string;
  count: number;
}

export interface WeekdayPoint {
  day: string;
  count: number;
}

export interface SharePoint {
  name: string;
  messageCount: number;
  percent: number;
  isCurrentUser: boolean;
}

export interface MediaSlice {
  name: string;
  value: number;
}

const MEDIA_COLORS = ['#6d3358', '#e89aae', '#c9b7d8', '#8a857a'];

function monthLabel(key: string): string {
  const [year, month] = key.split('-').map(Number);
  if (!year || !month) return key;
  const date = new Date(year, month - 1, 1);
  if (Number.isNaN(date.getTime())) return key;
  return date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

function Tip({ active, payload, label, unit }: { active?: boolean; payload?: Array<{ value?: number }>; label?: string; unit: string }) {
  if (!active || !payload?.length) return null;
  const value = Number(payload[0]?.value || 0);
  return (
    <div className="wdetail-tip" role="status">
      <strong>{label}</strong>
      <span>{value.toLocaleString()} {unit}</span>
    </div>
  );
}

export function ActivityChart({ points }: { points: MonthPoint[] }) {
  const reduce = useReducedMotion() === true;
  const data = points.map((point) => ({ ...point, label: monthLabel(point.month) }));
  return (
    <div className="wdetail-chart">
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B655A' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
          <YAxis hide />
          <Tooltip content={(props) => <Tip active={props.active} payload={props.payload as unknown as Array<{ value?: number }>} label={String(props.label || '')} unit="messages" />} />
          <Area type="monotone" dataKey="count" stroke="#6d3358" strokeWidth={2} fill="rgba(232,154,174,0.35)" isAnimationActive={!reduce} />
        </AreaChart>
      </ResponsiveContainer>
      <details className="wdetail-data">
        <summary>Monthly numbers</summary>
        <ul>
          {data.map((point) => (
            <li key={point.month}>{point.label}: {point.count.toLocaleString()} messages</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export function WeekdayChart({ points }: { points: WeekdayPoint[] }) {
  const reduce = useReducedMotion() === true;
  const data = points.map((point) => ({ ...point, short: point.day.slice(0, 3) }));
  return (
    <div className="wdetail-chart">
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <XAxis dataKey="short" tick={{ fontSize: 11, fill: '#6B655A' }} axisLine={false} tickLine={false} />
          <YAxis hide />
          <Tooltip content={(props) => <Tip active={props.active} payload={props.payload as unknown as Array<{ value?: number }>} label={String(data.find((item) => item.short === props.label)?.day || props.label || '')} unit="messages" />} />
          <Bar dataKey="count" radius={[8, 8, 0, 0]} fill="#6d3358" isAnimationActive={!reduce} />
        </BarChart>
      </ResponsiveContainer>
      <details className="wdetail-data">
        <summary>Weekday numbers</summary>
        <ul>
          {points.map((point) => (
            <li key={point.day}>{point.day}: {point.count.toLocaleString()} messages</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export function ParticipantChart({ points }: { points: SharePoint[] }) {
  const reduce = useReducedMotion() === true;
  return (
    <div className="wdetail-chart">
      <ResponsiveContainer width="100%" height={Math.max(160, points.length * 42)}>
        <BarChart data={points} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 4 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={96} tick={{ fontSize: 12, fill: '#524C42' }} axisLine={false} tickLine={false} />
          <Tooltip content={(props) => {
            const row = points.find((item) => item.name === props.label);
            if (!props.active || !row) return null;
            return (
              <div className="wdetail-tip" role="status">
                <strong>{row.name}{row.isCurrentUser ? ' (you)' : ''}</strong>
                <span>{row.messageCount.toLocaleString()} messages · {row.percent}% of messages with a known sender</span>
              </div>
            );
          }} />
          <Bar dataKey="messageCount" radius={[0, 8, 8, 0]} isAnimationActive={!reduce}>
            {points.map((point) => (
              <Cell key={point.name} fill={point.isCurrentUser ? '#e89aae' : '#6d3358'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MediaChart({ slices }: { slices: MediaSlice[] }) {
  const reduce = useReducedMotion() === true;
  const total = slices.reduce((sum, slice) => sum + slice.value, 0) || 1;
  return (
    <div className="wdetail-chart wdetail-chart-donut">
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie data={slices} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={2} isAnimationActive={!reduce}>
            {slices.map((slice, index) => (
              <Cell key={slice.name} fill={MEDIA_COLORS[index % MEDIA_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip content={(props) => {
            const row = slices.find((item) => item.name === props.label) || (props.payload?.[0] as { name?: string; value?: number } | undefined);
            const name = row && 'name' in row ? row.name : props.label;
            const value = Number(row && 'value' in row ? row.value : 0);
            if (!props.active || !name) return null;
            return (
              <div className="wdetail-tip" role="status">
                <strong>{name}</strong>
                <span>{value.toLocaleString()} · {Math.round((value / total) * 100)}%</span>
              </div>
            );
          }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
