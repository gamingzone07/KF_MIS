/* Layout pieces shared by both AGP dashboard tabs: numbered sections and status panels. */
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';

/** Numbered section heading used down the page. */
export function Section({ n, title, sub, right, children }: { n: number; title: string; sub?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="agp-sec">
      <header className="agp-sec-head">
        <span className="agp-sec-n">{n}</span>
        <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
        {right && <div className="agp-sec-right">{right}</div>}
      </header>
      {children}
    </section>
  );
}

/** One panel of a status strip (reporting status, data quality …). */
export function StatusItem({ icon, label, value, note, tone, action }: { icon: IconName; label: string; value: string; note: ReactNode; tone?: 'good' | 'warn' | 'info'; action?: ReactNode }) {
  return (
    <div className={`agp-status-item ${tone ? `is-${tone}` : ''}`}>
      <span className="agp-status-icon"><Icon name={icon} /></span>
      <div>
        <small>{label}</small>
        <b>{value}</b>
        <span>{note}{action ? <> · {action}</> : null}</span>
      </div>
    </div>
  );
}
