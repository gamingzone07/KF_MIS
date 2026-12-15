/* Reports module — MIS report templates mirroring the program Excel dashboards */
import { Fragment, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { db, useDb } from '@/store/db';
import { auth, useAuth } from '@/store/auth';
import { fmtDate, fmtDateTime, monthLabel, moneyShort, num, sum, uniq } from '@/lib/util';
import { clampRange, isoOf, rangeContains, resolveRange, type RangeSelection, type ResolvedRange } from '@/lib/dateRange';
import { exportExcel, exportPdf, type ExportColumn, type PdfSection } from '@/lib/export';
import { ChartCard, type ChartCardHandle } from '@/components/charts/ChartCard';
import { css, series } from '@/components/charts/chartSetup';
import { PageHead } from '@/components/ui/display';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { Icon, type IconName } from '@/components/ui/Icon';
import { toast } from '@/components/ui/toast';
import type { Activity, Program } from '@/types/models';
import './reports.css';

type Row = Record<string, unknown>;
type FilterKey = 'program' | 'programAll' | 'range' | 'block' | 'status';
interface RCol { key: string; label: string; num?: boolean; noTotal?: boolean; fmt?: (v: unknown) => string }
interface RChart {
  type: 'bar';
  horizontal?: boolean;
  stacked?: boolean;
  labels: string[];
  datasets: { label: string; data: number[]; backgroundColor: string | string[] }[];
}
interface RResult { columns: RCol[]; rows: Row[]; totalsFilter?: (r: Row) => boolean; totalsLabel?: string; chart?: RChart; chartSub?: string }
interface Filters { program: string; range: RangeSelection; block: string; status: string }
interface Ctx { f: Filters; R: ResolvedRange; progs: Program[] }
interface ReportDef {
  id: string; group: string; title: string; desc: string; ic: IconName;
  single?: boolean; requires?: string; filters: FilterKey[]; totals?: boolean;
  build: (c: Ctx) => RResult;
}

const STATUSES = ['Enrolled', 'Re-enrolled', 'Dropout', 'Migrated', 'Passed Out'];
const countTotal = (a: Activity) => {
  const p = db.program(a.program);
  return p ? sum(p.indicators.filter((i) => i.kind === 'count'), (i) => a.values[i.key]) : 0;
};
const pct1 = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const N = (v: unknown) => Number(v) || 0;

/* ---------- shared selectors ---------- */
const inRange = (c: Ctx, d: string) => rangeContains(c.R, d);
const pidList = (c: Ctx) => (c.f.program ? [c.f.program] : c.progs.map((p) => p.id));
const locs = (c: Ctx, pids: string[]) => auth.scoped('schools').filter((s) => pids.includes(s.program) && (!c.f.block || s.block === c.f.block));
function within<C extends 'beneficiaries' | 'activities' | 'reflections'>(c: Ctx, col: C, pids: string[]) {
  const ids = new Set(locs(c, pids).map((l) => l.id));
  return auth.scoped(col).filter((r) => pids.includes(r.program) && ids.has(r.location));
}
// calendar months covered by the selected range (open-ended ranges use the data's own dates)
function rangeMonths(c: Ctx, acts: Activity[]) {
  const w = clampRange(c.R, acts.map((a) => a.date));
  const out: { key: string; label: string; from: string; to: string }[] = [];
  const end = new Date(w.to + 'T00:00');
  for (let d = new Date(w.from.slice(0, 7) + '-01T00:00'); d <= end; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    const key = isoOf(d).slice(0, 7); const last = isoOf(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    out.push({ key, label: monthLabel(key), from: key + '-01' < w.from ? w.from : key + '-01', to: last > w.to ? w.to : last });
  }
  return out;
}
const progOf = (c: Ctx) => db.program(c.f.program) as Program;

/* ---------- report catalogue ---------- */
const ALL_REPORTS: ReportDef[] = [
  {
    id: 'monthly', group: 'Program progress', title: 'Monthly Progress Report', desc: 'Indicator totals month by month for one program.', ic: 'calendar', single: true, filters: ['program', 'range', 'block'], totals: true,
    build(c) {
      const p = progOf(c); const acts = within(c, 'activities', [p.id]); const ms = rangeMonths(c, acts);
      const columns: RCol[] = [{ key: 'label', label: 'Indicator' }, ...ms.map((m) => ({ key: m.key, label: m.label, num: true })), { key: 'total', label: 'Total', num: true }];
      const rows = p.indicators.map((i) => {
        const r: Row = { label: i.label + (i.kind === 'metric' ? ' (metric)' : ''), kind: i.kind };
        ms.forEach((m) => (r[m.key] = sum(acts.filter((a) => a.date >= m.from && a.date <= m.to), (a) => a.values[i.key])));
        r.total = sum(ms, (m) => r[m.key]);
        return r;
      });
      return {
        columns, rows, totalsFilter: (r) => r.kind === 'count', totalsLabel: 'Total activities (count indicators)',
        chart: { type: 'bar', labels: ms.map((m) => m.label), datasets: [{ label: 'Activities', data: ms.map((m) => sum(rows.filter((r) => r.kind === 'count'), (r) => r[m.key])), backgroundColor: series(p.slot) }] },
      };
    },
  },
  {
    id: 'location', group: 'Program progress', title: 'Village / School-wise Report', desc: 'Every indicator per school or centre.', ic: 'schools', single: true, filters: ['program', 'range', 'block'], totals: true,
    build(c) {
      const p = progOf(c); const acts = within(c, 'activities', [p.id]).filter((a) => inRange(c, a.date));
      const inds = p.indicators.filter((i) => i.kind === 'count');
      const columns: RCol[] = [{ key: 'name', label: p.locationType === 'School' ? 'School' : 'Village / Centre' }, { key: 'block', label: 'Block' }, { key: 'entries', label: 'Entries', num: true }, ...inds.map((i) => ({ key: i.key, label: i.label, num: true })), { key: 'total', label: 'Total', num: true }];
      const rows = locs(c, [p.id]).map((l) => {
        const a = acts.filter((x) => x.location === l.id);
        const r: Row = { name: l.name, block: l.block, entries: a.length };
        inds.forEach((i) => (r[i.key] = sum(a, (x) => x.values[i.key])));
        r.total = sum(inds, (i) => r[i.key]);
        return r;
      }).sort((a, b) => N(b.total) - N(a.total));
      const top = rows.slice(0, 12);
      return { columns, rows, chart: { type: 'bar', horizontal: true, labels: top.map((r) => String(r.name)), datasets: [{ label: 'Activities', data: top.map((r) => N(r.total)), backgroundColor: series(p.slot) }] } };
    },
  },
  {
    id: 'facilitator', group: 'Program progress', title: 'Facilitator-wise Report', desc: 'Indicator totals per facilitator.', ic: 'users', single: true, filters: ['program', 'range', 'block'], totals: true,
    build(c) {
      const p = progOf(c); const acts = within(c, 'activities', [p.id]).filter((a) => inRange(c, a.date));
      const inds = p.indicators.filter((i) => i.kind === 'count');
      const refl = within(c, 'reflections', [p.id]).filter((r) => inRange(c, r.date));
      const columns: RCol[] = [{ key: 'name', label: 'Facilitator' }, { key: 'entries', label: 'Entries', num: true }, { key: 'sessions', label: 'Sessions reflected', num: true }, ...inds.map((i) => ({ key: i.key, label: i.label, num: true })), { key: 'total', label: 'Total', num: true }];
      const names = uniq([...p.facilitators, ...acts.map((a) => a.facilitator)]);
      const rows = names.map((n) => {
        const a = acts.filter((x) => x.facilitator === n);
        const r: Row = { name: n, entries: a.length, sessions: refl.filter((x) => x.facilitator === n).length };
        inds.forEach((i) => (r[i.key] = sum(a, (x) => x.values[i.key])));
        r.total = sum(inds, (i) => r[i.key]);
        return r;
      }).sort((a, b) => N(b.total) - N(a.total));
      return { columns, rows, chart: { type: 'bar', horizontal: true, labels: rows.map((r) => String(r.name)), datasets: [{ label: 'Activities', data: rows.map((r) => N(r.total)), backgroundColor: series(p.slot) }] } };
    },
  },
  {
    id: 'programs', group: 'Program progress', title: 'Program Summary', desc: 'One line per program — reach, retention, activity and funding.', ic: 'programs', filters: ['range', 'block'], totals: true,
    build(c) {
      const columns: RCol[] = [{ key: 'name', label: 'Program' }, { key: 'locs', label: 'Locations', num: true }, { key: 'reg', label: 'Registered', num: true }, { key: 'active', label: 'Active', num: true }, { key: 'drop', label: 'Dropouts', num: true }, { key: 'acts', label: 'Activities', num: true }, { key: 'sessions', label: 'Sessions', num: true }, { key: 'att', label: 'Avg. attendance', num: true, noTotal: true }];
      if (auth.can('donors')) columns.push({ key: 'fund', label: 'Active funding (INR)', num: true });
      const rows = c.progs.map((p) => {
        const b = within(c, 'beneficiaries', [p.id]); const a = within(c, 'activities', [p.id]).filter((x) => inRange(c, x.date)); const r = within(c, 'reflections', [p.id]).filter((x) => inRange(c, x.date));
        return {
          name: p.name, locs: locs(c, [p.id]).length, reg: b.length, active: b.filter((x) => x.status === 'Enrolled' || x.status === 'Re-enrolled').length, drop: b.filter((x) => x.status === 'Dropout').length,
          acts: sum(a, countTotal), sessions: r.length, att: r.length ? Math.round(sum(r, (x) => x.students) / r.length) : 0,
          fund: sum(db.all('grants').filter((g) => g.program === p.id && g.status === 'Active'), (g) => g.amount), slot: p.slot,
        };
      });
      return { columns, rows, chart: { type: 'bar', labels: rows.map((r) => r.name), datasets: [{ label: 'Activities', data: rows.map((r) => r.acts), backgroundColor: rows.map((r) => series(r.slot)) }] } };
    },
  },
  {
    id: 'enrolment', group: 'Beneficiaries', title: 'Centre Enrolment Status', desc: 'Registered, dropouts, migration and enrolment rates per centre.', ic: 'beneficiaries', filters: ['programAll', 'block'], totals: true,
    build(c) {
      const pids = pidList(c); const bens = within(c, 'beneficiaries', pids);
      const columns: RCol[] = [{ key: 'name', label: 'Centre / School' }, { key: 'program', label: 'Program' }, { key: 'reg', label: 'Registered', num: true }, { key: 'enrolled', label: 'Enrolled', num: true }, { key: 'drop', label: 'Dropouts', num: true }, { key: 'mig', label: 'Migrated', num: true }, { key: 'passed', label: 'Passed out', num: true }, { key: 'dropRate', label: 'Dropout rate %', num: true, noTotal: true }, { key: 'migRate', label: 'Migration rate %', num: true, noTotal: true }, { key: 'enrRate', label: 'Enrolment rate %', num: true, noTotal: true }];
      const rows = locs(c, pids).map((l) => {
        const b = bens.filter((x) => x.location === l.id); const reg = b.length;
        const enrolled = b.filter((x) => x.status === 'Enrolled' || x.status === 'Re-enrolled').length; const drop = b.filter((x) => x.status === 'Dropout').length; const mig = b.filter((x) => x.status === 'Migrated').length;
        return { name: l.name, program: db.program(l.program)?.name ?? '', reg, enrolled, drop, mig, passed: b.filter((x) => x.status === 'Passed Out').length, dropRate: pct1(drop, reg), migRate: pct1(mig, reg), enrRate: pct1(enrolled, reg) };
      }).filter((r) => r.reg).sort((a, b) => b.dropRate - a.dropRate);
      const top = rows.slice(0, 12);
      return {
        columns, rows, chartSub: 'Top 12 centres by dropout rate',
        chart: { type: 'bar', horizontal: true, stacked: true, labels: top.map((r) => r.name), datasets: [{ label: 'Enrolled', data: top.map((r) => r.enrolled), backgroundColor: series(1) }, { label: 'Dropouts', data: top.map((r) => r.drop), backgroundColor: series(2) }, { label: 'Migrated', data: top.map((r) => r.mig), backgroundColor: series(3) }] },
      };
    },
  },
  {
    id: 'dropouts', group: 'Beneficiaries', title: 'Village-wise Dropout List', desc: 'Every dropout with family contact — for home-visit planning.', ic: 'alert', filters: ['programAll', 'block'],
    build(c) {
      const rows = within(c, 'beneficiaries', pidList(c)).filter((b) => b.status === 'Dropout')
        .map((b) => ({ centre: db.locationName(b.location), block: db.location(b.location)?.block, name: b.name, grade: b.grade, age: b.age, father: b.father, mother: b.mother, mobile: b.mobile, remarks: b.remarks }))
        .sort((a, b) => a.centre.localeCompare(b.centre) || a.name.localeCompare(b.name));
      return { columns: [{ key: 'centre', label: 'Village / Centre' }, { key: 'block', label: 'Block' }, { key: 'name', label: 'Student name' }, { key: 'grade', label: 'Class' }, { key: 'age', label: 'Age', num: true }, { key: 'father', label: "Father's name" }, { key: 'mother', label: "Mother's name" }, { key: 'mobile', label: 'Mobile' }, { key: 'remarks', label: 'Remarks' }], rows };
    },
  },
  {
    id: 'classwise', group: 'Beneficiaries', title: 'Class-wise Beneficiary List', desc: 'Students grouped by class.', ic: 'book', filters: ['programAll', 'block', 'status'],
    build(c) {
      const grades = db.data.masters.grades;
      const rows = within(c, 'beneficiaries', pidList(c)).filter((b) => !c.f.status || b.status === c.f.status)
        .map((b) => ({ grade: b.grade, name: b.name, centre: db.locationName(b.location), status: b.status, age: b.age, father: b.father, mobile: b.mobile }))
        .sort((a, b) => grades.indexOf(a.grade) - grades.indexOf(b.grade) || a.centre.localeCompare(b.centre));
      const byGrade = grades.map((g) => ({ g, n: rows.filter((r) => r.grade === g).length })).filter((x) => x.n);
      return {
        columns: [{ key: 'grade', label: 'Class' }, { key: 'name', label: 'Student name' }, { key: 'centre', label: 'Village / Centre' }, { key: 'status', label: 'Status' }, { key: 'age', label: 'Age', num: true }, { key: 'father', label: "Father's name" }, { key: 'mobile', label: 'Mobile' }], rows,
        chart: { type: 'bar', labels: byGrade.map((x) => x.g), datasets: [{ label: 'Students', data: byGrade.map((x) => x.n), backgroundColor: css('--brand') }] },
      };
    },
  },
  {
    id: 'reflection', group: 'Quality', title: 'Session Reflection Summary', desc: 'Visits, attendance, head-teacher presence and facility condition per location.', ic: 'reflections', filters: ['programAll', 'range', 'block'], totals: true,
    build(c) {
      const pids = pidList(c); const refl = within(c, 'reflections', pids).filter((r) => inRange(c, r.date));
      const rows = locs(c, pids).map((l) => {
        const r = refl.filter((x) => x.location === l.id); const n = r.length;
        return {
          name: l.name, program: db.program(l.program)?.name ?? '', sessions: n, students: sum(r, (x) => x.students), avg: n ? Math.round(sum(r, (x) => x.students) / n) : 0,
          hm: pct1(r.filter((x) => x.hmPresent === 'Yes').length, n), good: pct1(r.filter((x) => x.condition === 'Good' || x.condition === 'Excellent').length, n),
          follow: r.filter((x) => x.followUp === 'Yes').length, last: r.map((x) => x.date).sort().pop() || '',
        };
      }).sort((a, b) => b.sessions - a.sessions);
      return { columns: [{ key: 'name', label: 'School / Centre' }, { key: 'program', label: 'Program' }, { key: 'sessions', label: 'Sessions', num: true }, { key: 'students', label: 'Student-sessions', num: true }, { key: 'avg', label: 'Avg. attendance', num: true, noTotal: true }, { key: 'hm', label: 'Head teacher present %', num: true, noTotal: true }, { key: 'good', label: 'Good+ condition %', num: true, noTotal: true }, { key: 'follow', label: 'Follow-ups', num: true }, { key: 'last', label: 'Last visit', fmt: (v) => fmtDate(v ? String(v) : '') }], rows };
    },
  },
  {
    id: 'grants', group: 'Finance', title: 'Grant Utilisation Report', desc: 'Sanctioned, received, utilised and balance per grant.', ic: 'rupee', requires: 'donors', filters: ['programAll'], totals: true,
    build(c) {
      const pids = pidList(c);
      const rows = db.all('grants').filter((g) => pids.includes(g.program) && g.status !== 'Proposal')
        .map((g) => ({ title: g.title, donor: db.get('donors', g.donor)?.name, program: db.program(g.program)?.name ?? '', status: g.status, amount: g.amount, received: g.received, utilised: g.utilised, balance: g.received - g.utilised, util: pct1(g.utilised, g.received) }));
      return {
        columns: [{ key: 'title', label: 'Grant' }, { key: 'donor', label: 'Donor' }, { key: 'program', label: 'Program' }, { key: 'status', label: 'Status' }, { key: 'amount', label: 'Sanctioned (INR)', num: true }, { key: 'received', label: 'Received (INR)', num: true }, { key: 'utilised', label: 'Utilised (INR)', num: true }, { key: 'balance', label: 'Balance (INR)', num: true }, { key: 'util', label: 'Utilisation %', num: true, noTotal: true }], rows,
        chart: { type: 'bar', horizontal: true, labels: rows.map((r) => (r.title.length > 26 ? r.title.slice(0, 25) + '…' : r.title)), datasets: [{ label: 'Received', data: rows.map((r) => r.received), backgroundColor: series(1) }, { label: 'Utilised', data: rows.map((r) => r.utilised), backgroundColor: series(2) }] },
      };
    },
  },
];

const fmtCell = (c: RCol, v: unknown) => String(c.fmt ? c.fmt(v) : c.num ? num(v) : v ?? '');

export default function ReportsPage() {
  useDb();
  useAuth();
  const [params] = useSearchParams();
  const progs = auth.programs();
  const canExport = auth.can('reports', 'export');
  const REPORTS = ALL_REPORTS.filter((r) => !r.requires || auth.can(r.requires));

  const [currentId, setCurrentId] = useState(() => (REPORTS.find((r) => r.id === params.get('r')) || REPORTS[0]).id);
  const current = REPORTS.find((r) => r.id === currentId) || REPORTS[0];
  const [fState, setF] = useState<Filters>(() => ({ program: progs[0]?.id ?? '', range: { preset: 'fy' }, block: '', status: '' }));
  const chartRef = useRef<ChartCardHandle>(null);

  /* ---------- filters (normalised like the legacy renderFilters) ---------- */
  const has = (k: FilterKey) => current.filters.includes(k);
  const f: Filters = { ...fState };
  if (current.single && !f.program) f.program = progs[0]?.id ?? '';
  const blocks = uniq(auth.scoped('schools').filter((s) => !f.program || s.program === f.program).map((s) => s.block)).sort();
  if (!blocks.includes(f.block)) f.block = '';
  const R = resolveRange(f.range);
  const setFilter = (patch: Partial<Filters>) => setF({ ...f, ...patch });
  const selectReport = (id: string) => { setF(f); setCurrentId(id); };

  /* ---------- run & preview ---------- */
  const ctx: Ctx = { f, R, progs };
  const result: RResult = progs.length ? current.build(ctx) : { columns: [], rows: [] };
  const totalsRow = ((): Row | null => {
    if (!current.totals || !result.rows.length) return null;
    const base = result.totalsFilter ? result.rows.filter(result.totalsFilter) : result.rows;
    const t: Row = {};
    result.columns.forEach((c, i) => { t[c.key] = i === 0 ? (result.totalsLabel || 'Total') : c.num && !c.noTotal ? sum(base, (r) => r[c.key]) : ''; });
    return t;
  })();
  const filterSummary = (() => {
    const parts: string[] = [];
    if (current.filters.some((x) => x.startsWith('program'))) parts.push(f.program ? db.program(f.program)?.full ?? '' : 'All programs');
    if (has('range')) parts.push(R.text);
    if (f.block && has('block')) parts.push(`Block: ${f.block}`);
    if (f.status && has('status')) parts.push(`Status: ${f.status}`);
    return parts.join(' · ');
  })();
  const ch = result.chart && result.rows.length ? result.chart : null;

  /* ---------- export ---------- */
  const allRows = totalsRow ? [...result.rows, totalsRow] : result.rows;
  function toExcel() {
    if (!result.rows.length) return toast('Nothing to export for these filters.', 'info');
    const cols: ExportColumn<Row>[] = result.columns.map((c) => ({ label: c.label, value: (r) => (c.fmt ? c.fmt(r[c.key]) : r[c.key]) }));
    exportExcel(current.title, [{ name: current.title.slice(0, 31), title: `${current.title} — ${filterSummary}`, columns: cols, rows: allRows }]);
    db.log('Exported', 'reports', '—', `${current.title} (Excel) · ${filterSummary}`);
  }
  function toPdf() {
    if (!result.rows.length) return toast('Nothing to export for these filters.', 'info');
    const sections: PdfSection<Row>[] = [];
    const img = chartRef.current?.image();
    if (img && chartRef.current) sections.push({ image: img, ratio: chartRef.current.ratio() });
    sections.push({ columns: result.columns.map((c) => ({ label: c.label, value: (r: Row) => (c.num && r[c.key] !== '' ? num(r[c.key]) : c.fmt ? c.fmt(r[c.key]) : r[c.key]) })), rows: allRows });
    exportPdf({ title: current.title, subtitle: filterSummary, sections, orientation: result.columns.length > 7 ? 'landscape' : 'portrait', filename: current.title });
    db.log('Exported', 'reports', '—', `${current.title} (PDF) · ${filterSummary}`);
  }

  const programOpts = progs.map((p) => ({ value: p.id, label: p.name }));
  const sel = (id: string, label: string, opts: { value: string; label: string }[], val: string, onChange: (v: string) => void) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select className="select" id={id} value={val} onChange={(e) => onChange(e.target.value)}>
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );

  let group = '';
  return (
    <>
      <PageHead title="Reports" sub="Ready-made MIS reports — pick one, set filters, preview, then download as Excel or PDF." />
      <div className="reports-layout">
        <aside className="report-list" id="report-list" aria-label="Report templates">
          {REPORTS.map((r) => {
            const head = r.group !== group ? <div className="grp">{(group = r.group)}</div> : null;
            return (
              <Fragment key={r.id}>
                {head}
                <button className={`report-item ${r === current ? 'on' : ''}`} onClick={() => selectReport(r.id)}>
                  <Icon name={r.ic} /><span><strong>{r.title}</strong><span>{r.desc}</span></span>
                </button>
              </Fragment>
            );
          })}
        </aside>
        <section className="report-main">
          <div className="card report-filters" id="report-filters">
            <div className="rf-head">
              <div><h2>{current.title}</h2><p>{current.desc}</p></div>
              <div className="rf-actions">
                {canExport && <>
                  <button className="btn" onClick={toExcel}><Icon name="excel" />Excel</button>
                  <button className="btn" onClick={toPdf}><Icon name="pdf" />PDF</button>
                </>}
                <button className="btn" onClick={() => window.print()}><Icon name="printer" />Print</button>
              </div>
            </div>
            <div className="rf-row">
              {has('program') && sel('rf-program', 'Program', programOpts, f.program, (v) => setFilter({ program: v }))}
              {has('programAll') && sel('rf-program', 'Program', [...(progs.length > 1 ? [{ value: '', label: 'All programs' }] : []), ...programOpts], f.program, (v) => setFilter({ program: v }))}
              {has('range') && (
                <div className="field rf-range"><label>Period</label><span id="rf-range"><DateRangePicker value={f.range} label="Period" onChange={(s) => setFilter({ range: s })} /></span></div>
              )}
              {has('block') && sel('rf-block', 'Block', [{ value: '', label: 'All blocks' }, ...blocks.map((b) => ({ value: b, label: b }))], f.block, (v) => setFilter({ block: v }))}
              {has('status') && sel('rf-status', 'Status', [{ value: '', label: 'All statuses' }, ...STATUSES.map((s) => ({ value: s, label: s }))], f.status, (v) => setFilter({ status: v }))}
            </div>
          </div>

          {ch && (
            <ChartCard
              key={current.id} ref={chartRef} title={current.title} sub={result.chartSub || filterSummary}
              height={ch.horizontal && ch.labels.length > 8 ? 'tall' : ''}
              build={() => ({
                type: ch.type, horizontal: ch.horizontal, stacked: ch.stacked,
                data: { labels: ch.labels, datasets: ch.datasets.map((d) => ({ ...d })) },
                options: current.id === 'grants' ? { scales: { x: { ticks: { callback: (v: unknown) => moneyShort(v) } } } } : {},
              })}
              table={() => ({
                columns: [{ key: 'l', label: 'Label' }, ...ch.datasets.map((d, i) => ({ key: 'd' + i, label: d.label, num: true }))],
                rows: ch.labels.map((l, j) => { const o: Row = { l }; ch.datasets.forEach((d, i) => (o['d' + i] = d.data[j])); return o; }),
              })}
            />
          )}

          <div className="card" id="report-preview">
            <div className="report-preview-head">
              <div><strong>Preview</strong> <span className="meta">· {num(result.rows.length)} rows · {filterSummary}</span></div>
              <span className="meta">Generated {fmtDateTime(new Date().toISOString())}</span>
            </div>
            {result.rows.length ? (
              <div className="report-table-wrap">
                <table className="table compact">
                  <thead><tr>{result.columns.map((c) => <th key={c.key} className={c.num ? 'num' : ''}>{c.label}</th>)}</tr></thead>
                  <tbody>
                    {result.rows.map((r, i) => (
                      <tr key={i}>{result.columns.map((c) => <td key={c.key} className={c.num ? 'num' : ''}>{fmtCell(c, r[c.key])}</td>)}</tr>
                    ))}
                  </tbody>
                  {totalsRow && (
                    <tfoot>
                      <tr>{result.columns.map((c) => <td key={c.key} className={c.num ? 'num' : ''}>{c.num && totalsRow[c.key] !== '' ? num(totalsRow[c.key]) : String(totalsRow[c.key] ?? '')}</td>)}</tr>
                    </tfoot>
                  )}
                </table>
              </div>
            ) : (
              <div className="empty"><Icon name="search" /><strong>No data for these filters</strong>Try widening the month range or choosing another block.</div>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
