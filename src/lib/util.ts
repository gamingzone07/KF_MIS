/* Formatting and small collection helpers (ported from legacy Util). */

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad2 = (n: number) => String(n).padStart(2, '0');

/** "2026-09-18" → "18 Sep 2026" */
export function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d} ${MONTHS[+m - 1]} ${y}`;
}

export function fmtDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${pad2(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function ago(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  if (s < 86400 * 30) return Math.floor(s / 86400) + ' d ago';
  return fmtDate(iso);
}

export const monthKey = (iso?: string) => (iso ? iso.slice(0, 7) : '');
export function monthLabel(key?: string): string {
  if (!key) return '';
  const [y, m] = key.split('-');
  return `${MONTHS[+m - 1]} ${y}`;
}

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export const num = (n: unknown) => (Number(n) || 0).toLocaleString('en-IN');
export const money = (n: unknown) => '₹' + (Number(n) || 0).toLocaleString('en-IN');
export function moneyShort(n: unknown): string {
  const v = Number(n) || 0;
  if (v >= 1e7) return '₹' + (v / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
  if (v >= 1e5) return '₹' + (v / 1e5).toFixed(1).replace(/\.0$/, '') + ' L';
  return money(v);
}
export const pct = (a: number, b: number, d = 1) => (b ? ((a / b) * 100).toFixed(d).replace(/\.0$/, '') + '%' : '0%');

export const initials = (name?: string) =>
  String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export function avatarColor(name: string): string {
  const c = ['#c2410c', '#2a67c2', '#b7791f', '#8a4fbf', '#b8454f', '#5b6472', '#4a3aa7', '#a0602a'];
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return c[h % c.length];
}

export const sum = <T,>(arr: T[], fn: (x: T) => unknown) => arr.reduce((a, x) => a + (Number(fn(x)) || 0), 0);
export function groupBy<T>(arr: T[], fn: (x: T) => string): Record<string, T[]> {
  return arr.reduce<Record<string, T[]>>((m, x) => {
    const k = fn(x);
    (m[k] = m[k] || []).push(x);
    return m;
  }, {});
}
export const uniq = <T,>(arr: T[]) => [...new Set(arr)];

export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms = 200) {
  let t: ReturnType<typeof setTimeout> | undefined;
  return (...a: A) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

export const fyMonths = () => ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09'];

/** Join truthy class names. */
export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

/** Safe storage access (private windows / blocked storage throw). */
export const storage = {
  get(key: string, session = false): string | null {
    try { return (session ? sessionStorage : localStorage).getItem(key); } catch { return null; }
  },
  set(key: string, value: string, session = false) {
    try { (session ? sessionStorage : localStorage).setItem(key, value); } catch { /* unavailable */ }
  },
  remove(key: string, session = false) {
    try { (session ? sessionStorage : localStorage).removeItem(key); } catch { /* unavailable */ }
  },
};
