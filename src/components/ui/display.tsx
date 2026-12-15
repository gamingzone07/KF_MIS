/* Small presentational helpers: status badge, program chip, avatar, person cell, progress bar, KPI tiles. */
import type { ReactNode } from 'react';
import { db } from '@/store/db';
import { avatarColor, initials } from '@/lib/util';
import { Icon, type IconName } from './Icon';

export const STATUS_TONE: Record<string, string> = {
  Active: 'good', Enrolled: 'good', 'Re-enrolled': 'info', Verified: 'good', Functional: 'good', Closed: 'plain', Yes: 'good', Excellent: 'good', Good: 'good',
  Submitted: 'info', 'Set up': 'info', Proposal: 'info', Prospect: 'info', 'Passed Out': 'brand', Partial: 'warn', Okay: 'warn', Fair: 'warn',
  Draft: 'warn', Migrated: 'warn', 'Not started': 'warn', Lapsed: 'warn', Inactive: 'plain',
  Dropout: 'bad', Poor: 'bad', No: 'plain', Rejected: 'bad',
};

export function Badge({ status, tone, children }: { status?: string | null; tone?: string; children?: ReactNode }) {
  const label = children ?? status;
  if (!label) return <span className="muted">—</span>;
  return <span className={`badge ${tone ?? STATUS_TONE[String(status)] ?? ''}`}>{label}</span>;
}

export function ProgramChip({ id }: { id?: string | null }) {
  const p = db.program(id);
  if (!p) return <span className="muted">—</span>;
  return (
    <span className="chip">
      <span className="dot" style={{ background: `var(--series-${p.slot})` }} />
      {p.name}
    </span>
  );
}

export function Avatar({ name, size }: { name: string; size?: number }) {
  return (
    <span className="avatar" style={{ background: avatarColor(name), ...(size ? { width: size, height: size } : {}) }}>
      {initials(name)}
    </span>
  );
}

export function Who({ name, sub }: { name: string; sub?: ReactNode }) {
  return (
    <div className="who">
      <Avatar name={name} />
      <div className="who-text">
        <strong>{name}</strong>
        {sub ? <span>{sub}</span> : null}
      </div>
    </div>
  );
}

export function Progress({ value, max }: { value: number; max: number }) {
  const p = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="progress-row">
      <div className="progress" style={{ flex: 1 }}><span style={{ width: `${p}%` }} /></div>
      <small>{p}%</small>
    </div>
  );
}

export interface Kpi { label: string; value: ReactNode; meta?: ReactNode; icon?: IconName }

export function KpiTile({ label, value, meta, icon }: Kpi) {
  return (
    <div className="card kpi">
      <div className="kpi-label">
        {icon && <span className="kpi-icon"><Icon name={icon} /></span>}
        {label}
      </div>
      <div className="kpi-value">{value}</div>
      {meta ? <div className="kpi-meta">{meta}</div> : null}
    </div>
  );
}

export function KpiTiles({ items }: { items: Kpi[] }) {
  return <>{items.map((k, i) => <KpiTile key={i} {...k} />)}</>;
}

/** Page header used on every module page. */
export function PageHead({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub ? <p className="sub">{sub}</p> : null}
      </div>
      <div className="page-actions">{actions}</div>
    </div>
  );
}
