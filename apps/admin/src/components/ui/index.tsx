'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import type { IconName } from '@/lib/nav';
import { fmtNumber, initials } from '@/lib/format';

/* ── Badge ─────────────────────────────────────────────── */

export type Tone = 'neutral' | 'success' | 'warn' | 'danger' | 'info' | 'violet' | 'rose' | 'outline';

export function Badge({ tone = 'neutral', dot = false, children }: { tone?: Tone; dot?: boolean; children: ReactNode }) {
  return (
    <span className={`badge${tone === 'neutral' ? '' : ` badge-${tone}`}`}>
      {dot ? <span className="badge-dot" /> : null}
      {children}
    </span>
  );
}

/* ── Avatar ────────────────────────────────────────────── */

const avatarPalettes = [
  ['#f3d5de', '#e0aec0'],
  ['#e8dff3', '#cbb7e0'],
  ['#fbe3d8', '#efc3ae'],
  ['#dfe9f2', '#b9cfe3'],
  ['#e5efdf', '#c3ddb6'],
  ['#f6e6c8', '#e6caa0'],
];

export function Avatar({ name, size = 'md', online }: { name: string; size?: 'sm' | 'md' | 'lg'; online?: boolean }) {
  const hash = name.split('').reduce((total, char) => total + char.charCodeAt(0), 0);
  const [from, to] = avatarPalettes[hash % avatarPalettes.length];
  const className = size === 'sm' ? 'avatar avatar-sm' : size === 'lg' ? 'avatar avatar-lg' : 'avatar';
  return (
    <span className={className} style={{ background: `linear-gradient(140deg, ${from}, ${to})` }} title={name}>
      {initials(name)}
      {online ? (
        <span
          className="status-dot is-online"
          style={{ position: 'absolute', transform: 'translate(14px, 14px)' }}
        />
      ) : null}
    </span>
  );
}

/* ── Page header ───────────────────────────────────────── */

export function PageHeader({
  kicker,
  title,
  sub,
  actions,
}: {
  kicker?: string;
  title: string;
  sub?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-head">
      <div className="page-head-main">
        {kicker ? <div className="page-kicker">{kicker}</div> : null}
        <h1 className="page-title">{title}</h1>
        {sub ? <p className="page-sub">{sub}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}

/* ── Sparkline ─────────────────────────────────────────── */

function sparkPath(values: number[], width: number, height: number): string {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  return values
    .map((value, index) => {
      const x = (index / (values.length - 1 || 1)) * width;
      const y = height - ((value - min) / span) * (height - 4) - 2;
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function Sparkline({ values, color = '#b96f8d', height = 34 }: { values: number[]; color?: string; height?: number }) {
  const width = 120;
  const path = sparkPath(values, width, height);
  return (
    <svg className="stat-spark" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={`${path} L${width},${height} L0,${height} Z`} fill={color} opacity={0.1} />
      <path d={path} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ── Stat card ─────────────────────────────────────────── */

function useCountUp(value: number, duration = 850) {
  const [display, setDisplay] = useState(0);
  const frame = useRef<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setDisplay(value);
      return;
    }

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setDisplay(value);
      return;
    }

    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) {
        frame.current = requestAnimationFrame(tick);
      }
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [value, duration]);

  return display;
}

export function StatCard({
  label,
  value,
  delta,
  meta,
  icon,
  tone = 'rose',
  series,
  format = fmtNumber,
}: {
  label: string;
  value: number;
  delta?: number;
  meta?: string;
  icon: IconName;
  tone?: 'rose' | 'violet' | 'info' | 'success';
  series?: number[];
  format?: (value: number) => string;
}) {
  const display = useCountUp(value);
  const deltaClass = delta === undefined ? '' : delta > 0.4 ? 'delta-up' : delta < -0.4 ? 'delta-down' : 'delta-flat';
  const iconClass = tone === 'rose' ? 'stat-icon' : `stat-icon is-${tone}`;

  return (
    <div className="card stat reveal">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <span className={iconClass}>
          <Icon name={icon} size={17} />
        </span>
      </div>
      <div>
        <div className="stat-value">{format(display)}</div>
        <div className="stat-row" style={{ marginTop: 8 }}>
          {delta !== undefined ? (
            <span className={`delta ${deltaClass}`}>
              <Icon name={delta >= 0 ? 'arrowUpRight' : 'arrowDownRight'} size={12} />
              {Math.abs(delta).toFixed(1)}%
            </span>
          ) : (
            <span />
          )}
          {meta ? <span className="stat-meta">{meta}</span> : null}
        </div>
      </div>
      {series ? <Sparkline values={series} /> : null}
    </div>
  );
}

/* ── Progress ──────────────────────────────────────────── */

export function Progress({ value, tone = 'rose', label }: { value: number; tone?: 'rose' | 'primary' | 'success' | 'warn' | 'danger'; label?: string }) {
  const barClass = tone === 'rose' ? 'progress-bar is-rose' : tone === 'primary' ? 'progress-bar' : `progress-bar is-${tone}`;
  return (
    <div>
      {label ? (
        <div className="progress-label">
          <span>{label}</span>
          <strong>{Math.round(value)}%</strong>
        </div>
      ) : null}
      <div className="progress">
        <div className={barClass} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
}

/* ── Key/value list ────────────────────────────────────── */

export function KV({ rows }: { rows: Array<{ key: string; value: ReactNode }> }) {
  return (
    <div className="kv">
      {rows.map((row) => (
        <div className="kv-row" key={row.key}>
          <span className="kv-key">{row.key}</span>
          <span className="kv-val">{row.value}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Toggle ────────────────────────────────────────────── */

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange?: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      className={`toggle${checked ? ' is-on' : ''}`}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange?.(!checked)}
    />
  );
}

export function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange?: (next: boolean) => void;
}) {
  return (
    <div className="toggle-row">
      <div className="toggle-copy">
        <strong>{title}</strong>
        <span>{description}</span>
      </div>
      <Toggle checked={checked} onChange={onChange} label={title} />
    </div>
  );
}

/* ── Tabs & segmented ──────────────────────────────────── */

export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ id: string; label: string; count?: number }>;
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          className={`tab${active === tab.id ? ' is-active' : ''}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
          {tab.count !== undefined ? <span className="tab-count">{tab.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Segmented({
  options,
  active,
  onChange,
}: {
  options: Array<{ id: string; label: string }>;
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="segmented">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={`seg-btn${active === option.id ? ' is-on' : ''}`}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/* ── Drawer ────────────────────────────────────────────── */

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  wide,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  wide?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div className="overlay" onClick={onClose} role="presentation">
      <aside
        className={`drawer${wide ? ' is-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : 'Details'}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer-head">
          <div>
            <div className="drawer-title">{title}</div>
            {subtitle ? <div className="drawer-sub">{subtitle}</div> : null}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer ? <div className="drawer-foot">{footer}</div> : null}
      </aside>
    </div>,
    document.body,
  );
}

/* ── Empty state ───────────────────────────────────────── */

export function EmptyState({ icon = 'search', title, body }: { icon?: IconName; title: string; body?: string }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name={icon} size={20} />
      </span>
      <strong>{title}</strong>
      {body ? <p>{body}</p> : null}
    </div>
  );
}

/* ── Callout ───────────────────────────────────────────── */

export function Callout({
  tone = 'info',
  icon = 'alert',
  children,
}: {
  tone?: 'info' | 'warn' | 'danger' | 'rose';
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <div className={`callout callout-${tone}`}>
      <Icon name={icon} size={16} />
      <div>{children}</div>
    </div>
  );
}

/* ── Search input ──────────────────────────────────────── */

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="searchbox">
      <Icon name="search" size={16} />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
