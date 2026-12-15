/* Date ranges — a selection is { preset, from?, to? } (custom uses from/to as YYYY-MM-DD).
   resolve() turns it into concrete dates + labels; contains() tests a record date. */
import { MONTHS, MONTHS_FULL, fmtDate, today } from './util';
import { db } from '@/store/db';

export type PresetId =
  | 'today' | 'week' | 'last7' | 'month' | 'lastmonth' | 'last30'
  | 'quarter' | 'lastquarter' | 'fy' | 'lastfy' | 'year' | 'all' | 'custom';

export interface RangeSelection { preset: PresetId; from?: string | null; to?: string | null }
export interface ResolvedRange {
  preset: PresetId;
  from: string | null;
  to: string | null;
  label: string;
  span: string;
  text: string;
}
export interface Bucket { key: string; from: string; to: string; label: string }

export const PRESETS: { id: PresetId; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'last7', label: 'Last 7 days' },
  { id: 'month', label: 'This month' },
  { id: 'lastmonth', label: 'Last month' },
  { id: 'last30', label: 'Last 30 days' },
  { id: 'quarter', label: 'This quarter' },
  { id: 'lastquarter', label: 'Last quarter' },
  { id: 'fy', label: 'This financial year' },
  { id: 'lastfy', label: 'Last financial year' },
  { id: 'year', label: 'This calendar year' },
  { id: 'all', label: 'All time' },
];

const pad2 = (n: number) => String(n).padStart(2, '0');
export const isoOf = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const fyStartMonth = () => {
  const m = MONTHS_FULL.indexOf(db.data?.org?.fyStart || 'April');
  return m < 0 ? 3 : m;
};
export const fyLabel = (startYear: number) => `FY ${startYear}-${String(startYear + 1).slice(2)}`;

export function resolveRange(sel?: RangeSelection | null): ResolvedRange {
  const s: RangeSelection = sel || { preset: 'all' };
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const y = now.getFullYear(), m = now.getMonth();
  const fsm = fyStartMonth();
  const fyY = m >= fsm ? y : y - 1;
  const qStart = Math.floor(m / 3) * 3;
  let from: Date | null = null, to: Date | null = null, label = '';
  switch (s.preset) {
    case 'today': from = to = now; label = 'Today'; break;
    case 'week': { const dow = (now.getDay() + 6) % 7; from = addDays(now, -dow); to = addDays(from, 6); label = 'This week'; break; }
    case 'last7': from = addDays(now, -6); to = now; label = 'Last 7 days'; break;
    case 'month': from = new Date(y, m, 1); to = new Date(y, m + 1, 0); label = `${MONTHS_FULL[m]} ${y}`; break;
    case 'lastmonth': from = new Date(y, m - 1, 1); to = new Date(y, m, 0); label = `${MONTHS_FULL[from.getMonth()]} ${from.getFullYear()}`; break;
    case 'last30': from = addDays(now, -29); to = now; label = 'Last 30 days'; break;
    case 'quarter': case 'lastquarter': {
      const qs = s.preset === 'quarter' ? qStart : qStart - 3;
      from = new Date(y, qs, 1); to = new Date(y, qs + 3, 0);
      const fq = Math.floor((((from.getMonth() - fsm) + 12) % 12) / 3) + 1;
      const fyOfQ = from.getMonth() >= fsm ? from.getFullYear() : from.getFullYear() - 1;
      label = `Q${fq} ${fyLabel(fyOfQ)}`; break;
    }
    case 'fy': from = new Date(fyY, fsm, 1); to = new Date(fyY + 1, fsm, 0); label = fyLabel(fyY); break;
    case 'lastfy': from = new Date(fyY - 1, fsm, 1); to = new Date(fyY, fsm, 0); label = fyLabel(fyY - 1); break;
    case 'year': from = new Date(y, 0, 1); to = new Date(y, 11, 31); label = `Year ${y}`; break;
    case 'custom': from = s.from ? new Date(s.from + 'T00:00') : null; to = s.to ? new Date(s.to + 'T00:00') : null; label = 'Custom range'; break;
    default: label = 'All time';
  }
  const f = from ? isoOf(from) : null, t = to ? isoOf(to) : null;
  const span = f && t ? (f === t ? fmtDate(f) : `${fmtDate(f)} – ${fmtDate(t)}`) : f ? `From ${fmtDate(f)}` : t ? `Until ${fmtDate(t)}` : 'No date limit';
  return { preset: s.preset || 'all', from: f, to: t, label, span, text: s.preset === 'custom' ? span : `${label}${f ? ` (${span})` : ''}` };
}

export function rangeContains(r: { from: string | null; to: string | null }, date?: string | null): boolean {
  if (!date) return !r.from && !r.to;
  const d = String(date).slice(0, 10);
  return (!r.from || d >= r.from) && (!r.to || d <= r.to);
}

/** Same-length period immediately before r (for "vs previous period"). */
export function previousRange(r: { from: string | null; to: string | null }): { from: string; to: string } | null {
  if (!r.from || !r.to) return null;
  const f = new Date(r.from + 'T00:00'), t = new Date(r.to + 'T00:00');
  if (f.getDate() === 1 && addDays(t, 1).getDate() === 1) {
    const n = (t.getFullYear() - f.getFullYear()) * 12 + t.getMonth() - f.getMonth() + 1;
    return { from: isoOf(new Date(f.getFullYear(), f.getMonth() - n, 1)), to: isoOf(new Date(f.getFullYear(), f.getMonth(), 0)) };
  }
  const days = Math.round((t.getTime() - f.getTime()) / 864e5) + 1;
  return { from: isoOf(addDays(f, -days)), to: isoOf(addDays(f, -1)) };
}

/** Fill open ends of a range from the data itself (e.g. "All time"). */
export function clampRange<R extends { from: string | null; to: string | null }>(r: R, dates: Array<string | null | undefined>, capToday = true): R & { from: string; to: string } {
  const ds = dates.filter(Boolean).map((d) => String(d).slice(0, 10)).sort();
  const from = r.from || ds[0] || today();
  let to = r.to || ds[ds.length - 1] || today();
  if (capToday && to > today() && from <= today()) to = today();
  return { ...r, from, to };
}

/** Time buckets for charts: daily ≤ 31 days, weekly ≤ 120 days, else monthly. */
export function rangeBuckets(r: { from: string; to: string }): { unit: 'day' | 'week' | 'month'; list: Bucket[] } {
  const f = new Date(r.from + 'T00:00'), t = new Date(r.to + 'T00:00');
  const days = Math.round((t.getTime() - f.getTime()) / 864e5) + 1;
  const out: Bucket[] = [];
  if (days <= 31) {
    for (let d = f; d <= t; d = addDays(d, 1)) out.push({ key: isoOf(d), from: isoOf(d), to: isoOf(d), label: `${pad2(d.getDate())} ${MONTHS[d.getMonth()]}` });
    return { unit: 'day', list: out };
  }
  if (days <= 120) {
    for (let d = addDays(f, -((f.getDay() + 6) % 7)); d <= t; d = addDays(d, 7)) {
      const e = addDays(d, 6);
      out.push({ key: isoOf(d), from: isoOf(d < f ? f : d), to: isoOf(e > t ? t : e), label: `Wk of ${pad2(d.getDate())} ${MONTHS[d.getMonth()]}` });
    }
    return { unit: 'week', list: out };
  }
  for (let d = new Date(f.getFullYear(), f.getMonth(), 1); d <= t; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    const e = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    out.push({ key: isoOf(d).slice(0, 7), from: isoOf(d < f ? f : d), to: isoOf(e > t ? t : e), label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}` });
  }
  return { unit: 'month', list: out };
}
