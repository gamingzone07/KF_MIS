/* Date range picker — preset list + custom from/to, using the .dr styles. Controlled component. */
import { useEffect, useRef, useState } from 'react';
import { PRESETS, resolveRange, type RangeSelection } from '@/lib/dateRange';
import { Icon } from './Icon';

export interface DateRangePickerProps {
  value: RangeSelection;
  onChange: (sel: RangeSelection) => void;
  label?: string;
  align?: 'left' | 'right';
}

export function DateRangePicker({ value, onChange, label = 'Date', align = 'left' }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const r = resolveRange(value);
  const [from, setFrom] = useState(r.from || '');
  const [to, setTo] = useState(r.to || '');
  const [err, setErr] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const cur = resolveRange(value);
    setFrom(cur.from || ''); setTo(cur.to || ''); setErr('');
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open, value]);

  const choose = (s: RangeSelection) => { setOpen(false); onChange(s); };
  const apply = () => {
    if (!from && !to) return setErr('Pick at least one date.');
    if (from && to && from > to) return setErr('From must be on or before To.');
    setErr('');
    choose({ preset: 'custom', from: from || null, to: to || null });
  };

  return (
    <div className={`dr ${value.preset !== 'all' ? 'active' : ''}`} ref={ref}>
      <button type="button" className="btn dr-btn" aria-haspopup="dialog" aria-expanded={open} title={r.text} onClick={() => setOpen((o) => !o)}>
        <Icon name="calendar" />
        <span className="dr-text"><span className="dr-k">{label}:</span> {value.preset === 'custom' ? r.span : r.label}</span>
        <Icon name="chevronDown" />
      </button>
      <div className={`dr-panel ${align === 'right' ? 'right' : ''} ${open ? 'open' : ''}`} role="dialog" aria-label={`${label} range`}>
        <div className="dr-presets">
          {PRESETS.map((p) => {
            const rr = resolveRange({ preset: p.id });
            return (
              <button key={p.id} type="button" className={`dr-opt ${value.preset === p.id ? 'on' : ''}`} onClick={() => choose({ preset: p.id })}>
                <span>{p.label}</span><small>{rr.from ? rr.span : ''}</small>
              </button>
            );
          })}
        </div>
        <div className="dr-custom">
          <strong>Custom range</strong>
          <label>From<input type="date" className="input input-sm" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>To<input type="date" className="input input-sm" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <div className="dr-err">{err}</div>
          <button type="button" className="btn btn-primary btn-sm" onClick={apply}>Apply range</button>
        </div>
      </div>
    </div>
  );
}
