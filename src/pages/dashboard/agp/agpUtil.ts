/* Shared AGP dashboard helpers: KPI metadata, FY/month maths, filters and totals. */
import { db } from '@/store/db';
import { auth } from '@/store/auth';
import { MONTHS_FULL } from '@/lib/util';
import { fyLabel } from '@/lib/dateRange';
import type { IconName } from '@/components/ui/Icon';
import type { Activity, Beneficiary, Indicator } from '@/types/models';

export const PROGRAM = 'AGP';
/** FY months in order: April … March */
export const FY_MONTHS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];

/** short column headers + icons for the 12 KPIs (full names stay in card titles / tooltips) */
export const KPI_META: Record<string, { short: string; icon: IconName }> = {
  baseline: { short: 'Baseline', icon: 'reports' },
  orientation: { short: 'Orientation', icon: 'users' },
  sports: { short: 'Sports', icon: 'trend' },
  library: { short: 'Library', icon: 'book' },
  hem: { short: 'H-E-M', icon: 'edit' },
  parenting: { short: 'Parenting', icon: 'user' },
  exposure: { short: 'Exposure', icon: 'pin' },
  reenroll: { short: 'Re-enrol', icon: 'refresh' },
  schemes: { short: 'Schemes', icon: 'checkCircle' },
  enrollment: { short: 'Enrolment', icon: 'beneficiaries' },
  pass8: { short: '8th pass', icon: 'schools' },
  pass10: { short: '10th pass', icon: 'schools' },
};
/** The 12 KPIs in three themes — the scorecard, charts and summary tables all use this order. */
export const KPI_GROUPS: { id: string; title: string; sub: string; icon: IconName; keys: string[] }[] = [
  { id: 'edu', title: 'Enrolment & education', sub: 'Girls brought into and kept in school', icon: 'beneficiaries', keys: ['enrollment', 'reenroll', 'pass8', 'pass10'] },
  { id: 'learn', title: 'Learning & life skills', sub: 'Sessions run at the centres', icon: 'book', keys: ['baseline', 'library', 'hem', 'sports'] },
  { id: 'comm', title: 'Family & community', sub: 'Parents, peers, institutions and entitlements', icon: 'users', keys: ['orientation', 'parenting', 'exposure', 'schemes'] },
];
/** Indicators sorted into KPI_GROUPS order (any unknown KPI goes last). */
export const orderedIndicators = (inds: Indicator[]) => {
  const order = KPI_GROUPS.flatMap((g) => g.keys);
  const rank = (k: string) => (order.includes(k) ? order.indexOf(k) : 99);
  return [...inds].sort((a, b) => rank(a.key) - rank(b.key));
};
/** KPIs whose numbers come from the real AGP registry (enrolment dates, pass-out lists) */
export const REAL_KPIS = new Set(['enrollment', 'pass8', 'pass10']);

export const fyOf = (date: string) => { const y = +date.slice(0, 4), m = +date.slice(5, 7); return m >= 4 ? y : y - 1; };
export const monthOf = (date: string) => +date.slice(5, 7);
export const yearOfMonth = (fy: number, m: number) => (m >= 4 ? fy : fy + 1);
export const monthName = (fy: number, m: number) => `${MONTHS_FULL[m - 1]} ${yearOfMonth(fy, m)}`;

export type Totals = Record<string, number>;
export const totalsOf = (inds: Indicator[], list: Activity[]): Totals =>
  Object.fromEntries(inds.map((i) => [i.key, list.reduce((s, a) => s + (Number(a.values[i.key]) || 0), 0)]));

/** The dashboard's current filter selection (month 0 = all months, '' = all). */
export interface AgpFilters { fy: number; month: number; village: string; facilitator: string }

export const filterText = (f: AgpFilters) =>
  `${fyLabel(f.fy)} · ${f.month ? monthName(f.fy, f.month) : 'all months'} · ${f.village ? db.locationName(f.village) : 'all villages'} · ${f.facilitator || 'all facilitators'}`;

/** Program structure targets (from the program overview). */
export interface AgpTargets { centres: number; peerLeadersPerCentre: number; facilitators: number; studentsPerCentre: [number, number] }
export const agpTargets = (): AgpTargets =>
  (db.program(PROGRAM)?.targets as AgpTargets | undefined) ?? { centres: 11, peerLeadersPerCentre: 2, facilitators: 5, studentsPerCentre: [15, 20] };

export const agpEntries = () => auth.scoped('activities').filter((a) => a.program === PROGRAM);
export const agpGirls = () => auth.scoped('beneficiaries').filter((b) => b.program === PROGRAM);

/** Entries matching the filters; pass `ignore` to drop some filters (e.g. a table that is per village). */
export function filterEntries(list: Activity[], f: AgpFilters, ignore: Array<keyof AgpFilters> = []) {
  return list.filter((a) => fyOf(a.date) === f.fy
    && (ignore.includes('month') || !f.month || monthOf(a.date) === f.month)
    && (ignore.includes('village') || !f.village || a.location === f.village)
    && (ignore.includes('facilitator') || !f.facilitator || a.facilitator === f.facilitator));
}

/** Villages a facilitator reported for in the FY (girls have no facilitator, so filter them by village). */
const facilitatorVillages = (f: AgpFilters) => new Set(agpEntries().filter((a) => fyOf(a.date) === f.fy && a.facilitator === f.facilitator).map((a) => a.location));

/** Real girls behind the registry-based KPIs, for the current filters. */
export function girlsForKpi(key: string, f: AgpFilters): Beneficiary[] | null {
  if (!REAL_KPIS.has(key)) return null;
  const facVillages = f.facilitator ? facilitatorVillages(f) : null;
  const inPlace = (b: Beneficiary) => !!b.location && (!f.village || b.location === f.village) && (!facVillages || facVillages.has(b.location));
  if (key === 'enrollment') {
    return agpGirls().filter((b) => inPlace(b) && b.enrolledOn && fyOf(b.enrolledOn) === f.fy && (!f.month || monthOf(b.enrolledOn) === f.month));
  }
  // pass-outs are counted in April of the pass-out year (= that year's FY)
  const cls = key === 'pass8' ? 8 : 10;
  if (f.month && f.month !== 4) return [];
  return agpGirls().filter((b) => {
    if (!inPlace(b)) return false;
    const m = String(b.remarks || '').match(new RegExp(`Passed Class ${cls} \\((\\d{4})\\)`));
    return !!m && +m[1] === f.fy;
  });
}
