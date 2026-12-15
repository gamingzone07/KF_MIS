/* Dashboard module — KPIs, charts and tables across programs the user can see */
import { useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { db, useDb } from '@/store/db';
import { auth, useAuth } from '@/store/auth';
import { fmtDate, groupBy, moneyShort, num, pct, sum, today, uniq } from '@/lib/util';
import { clampRange, previousRange, rangeBuckets, rangeContains, resolveRange, type RangeSelection } from '@/lib/dateRange';
import { exportExcel, exportPdf, type ExportColumn, type PdfSection } from '@/lib/export';
import { href } from '@/config/nav';
import { ChartCard, type ChartCardHandle } from '@/components/charts/ChartCard';
import { css, series } from '@/components/charts/chartSetup';
import { Badge, KpiTiles, PageHead, ProgramChip, type Kpi } from '@/components/ui/display';
import { DataTable, useDataTable, type Column } from '@/components/ui/DataTable';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { ExportButton } from '@/components/ui/ExportButton';
import { Icon, type IconName } from '@/components/ui/Icon';
import type { Activity } from '@/types/models';
import { AgpDashboard } from './agp/AgpDashboard';
import './dashboard.css';

const STATUSES = ['Enrolled', 'Re-enrolled', 'Dropout', 'Migrated', 'Passed Out'];
const DEFAULT_RANGE: RangeSelection = { preset: 'fy' };
const UNIT_WORD = { day: 'day', week: 'week', month: 'month' } as const;
const UNIT_LABEL = { day: 'Day', week: 'Week', month: 'Month' } as const;

const countTotal = (a: Activity) => {
  const p = db.program(a.program);
  return p ? sum(p.indicators.filter((i) => i.kind === 'count'), (i) => a.values[i.key]) : 0;
};

interface DashKpi extends Kpi { value: string; metaText: string }
type TrendRow = Record<string, string | number> & { month: string };
interface LabelRow { label: string; n: number; color: string }
interface FacRow { label: string; n: number; entries: number }
interface LocRow {
  id: string; name: string; program: string; block: string; active: number; reg: number; drop: number;
  rate: number; acts: number; last: string; stale: boolean;
}
interface AttnItem { tone: 'info' | 'warn' | 'bad'; ic: IconName; t: string; s: string; n: number; to: string | null }

/** Programs with their own dedicated dashboard (selected via the Program filter or ?program=). */
const PROGRAM_DASHBOARDS: Record<string, (p: { canSwitch: boolean }) => ReactNode> = {
  AGP: (p) => <AgpDashboard {...p} />,
};

export default function DashboardPage() {
  useAuth();
  const [params] = useSearchParams();
  const progs = auth.programs();
  const forced = progs.length === 1 ? progs[0].id : null;
  const program = forced || params.get('program') || '';
  const dedicated = PROGRAM_DASHBOARDS[program];
  if (dedicated) return <>{dedicated({ canSwitch: !forced })}</>;
  return <OverviewDashboard />;
}

function OverviewDashboard() {
  useDb();
  useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const me = auth.user();
  const progs = auth.programs();

  const [program, setProgram] = useState<string>(() => (progs.length === 1 ? progs[0].id : params.get('program') || ''));
  const [range, setRange] = useState<RangeSelection>({ ...DEFAULT_RANGE });
  const [blockSel, setBlock] = useState('');
  const trendRef = useRef<ChartCardHandle>(null);

  /* ---------- filters ---------- */
  const blocks = uniq(auth.scoped('schools').filter((s) => !program || s.program === program).map((s) => s.block)).sort();
  const block = blocks.includes(blockSel) ? blockSel : '';

  /* ---------- data selectors ---------- */
  const ps = program ? progs.filter((p) => p.id === program) : progs;
  const pids = ps.map((p) => p.id);
  const locs = auth.scoped('schools').filter((s) => pids.includes(s.program) && (!block || s.block === block));
  const locIds = new Set(locs.map((l) => l.id));
  const inLoc = (r: { program: string; location: string }) => pids.includes(r.program) && locIds.has(r.location);
  const R = resolveRange(range);
  const inRange = (r: { date: string }) => rangeContains(R, r.date);
  const bens = auth.scoped('beneficiaries').filter(inLoc);
  const actsAll = auth.scoped('activities').filter(inLoc);
  const reflAll = auth.scoped('reflections').filter(inLoc);
  // concrete window for the trend chart ("All time" / open ends fall back to the data's own dates)
  const win = clampRange(R, [...actsAll.map((a) => a.date), ...reflAll.map((r) => r.date)]);
  const acts = actsAll.filter(inRange);
  const refl = reflAll.filter(inRange);
  const newBens = bens.filter((b) => rangeContains(R, b.enrolledOn));
  const periodLabel = R.text;

  /* ---------- KPIs ---------- */
  const kpis = ((): DashKpi[] => {
    const active = bens.filter((b) => b.status === 'Enrolled' || b.status === 'Re-enrolled').length;
    const drop = bens.filter((b) => b.status === 'Dropout').length;
    const re = bens.filter((b) => b.status === 'Re-enrolled').length;
    const total = sum(acts, countTotal);
    // compare with the same-length period just before the selected one
    let delta: ReactNode = null, deltaText = '';
    const prevR = previousRange(R);
    if (prevR) {
      const prev = sum(actsAll.filter((a) => rangeContains(prevR, a.date)), countTotal);
      if (prev) {
        const d = Math.round(((total - prev) / prev) * 100);
        const arrow = `${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}%`;
        delta = <><span className={d >= 0 ? 'up' : 'down'}>{arrow}</span> vs previous period</>;
        deltaText = `${arrow} vs previous period`;
      } else if (total) { delta = 'no activity in previous period'; deltaText = 'no activity in previous period'; }
    }
    const visited = new Set([...acts.map((a) => a.location), ...refl.map((r) => r.location)]).size;
    const avgAtt = refl.length ? Math.round(sum(refl, (r) => r.students) / refl.length) : 0;
    const k = (label: string, value: string, metaText: string, icon: IconName, meta?: ReactNode): DashKpi => ({ label, value, meta: meta ?? metaText, metaText, icon });
    const actMeta = `${acts.length} entries`;
    const list: DashKpi[] = [
      k('Active beneficiaries', num(active), `of ${num(bens.length)} registered · ${newBens.length} enrolled in period`, 'beneficiaries'),
      k('Dropout rate', pct(drop, bens.length), `${drop} dropouts · ${re} re-enrolled`, 'alert'),
      k('Schools & centres', num(locs.length), `${locs.filter((l) => l.status === 'Active').length} active · ${visited} visited in period`, 'schools'),
      k('Activities conducted', num(total), deltaText ? `${actMeta} · ${deltaText}` : actMeta, 'activities', delta ? <>{actMeta} · {delta}</> : actMeta),
      k('Sessions reflected', num(refl.length), `avg. ${avgAtt} students per session`, 'reflections'),
    ];
    if (auth.can('donors')) {
      const g = db.all('grants').filter((x) => x.status === 'Active' && pids.includes(x.program));
      list.push(k('Fund utilisation', pct(sum(g, (x) => x.utilised), sum(g, (x) => x.received)), `${moneyShort(sum(g, (x) => x.utilised))} of ${moneyShort(sum(g, (x) => x.received))} received`, 'rupee'));
    } else {
      list.push(k('Entries verified', pct(acts.filter((a) => a.status === 'Verified').length, acts.length), `${acts.filter((a) => a.status === 'Submitted').length} awaiting verification`, 'checkCircle'));
    }
    return list;
  })();

  /* ---------- chart data ---------- */
  const buckets = rangeBuckets(win);
  const trendRows: TrendRow[] = buckets.list.map((b) => {
    const row: TrendRow = { month: b.label };
    ps.forEach((p) => (row[p.id] = sum(actsAll.filter((a) => a.program === p.id && a.date >= b.from && a.date <= b.to), countTotal)));
    return row;
  });
  const statusRows = STATUSES.map((s) => ({ status: s, n: bens.filter((b) => b.status === s).length }));
  const indicatorRows: LabelRow[] = ps.length === 1
    ? ps[0].indicators.filter((i) => i.kind === 'count').map((i) => ({ label: i.label, n: sum(acts, (a) => a.values[i.key]), color: series(ps[0].slot) })).sort((a, b) => b.n - a.n)
    : ps.map((p) => ({ label: p.name, n: sum(acts.filter((a) => a.program === p.id), countTotal), color: series(p.slot) }));
  const facRows: FacRow[] = Object.entries(groupBy(acts, (a) => a.facilitator))
    .map(([f, a]) => ({ label: f, n: sum(a, countTotal), entries: a.length }))
    .sort((a, b) => b.n - a.n).slice(0, 10);

  /* ---------- location table ---------- */
  const t0 = today();
  const locRows: LocRow[] = locs.map((l) => {
    const b = bens.filter((x) => x.location === l.id);
    const reg = b.length, drop = b.filter((x) => x.status === 'Dropout').length;
    const last = reflAll.filter((r) => r.location === l.id).map((r) => r.date).sort().pop() || '';
    return {
      id: l.id, name: l.name, program: l.program, block: l.block,
      active: b.filter((x) => x.status === 'Enrolled' || x.status === 'Re-enrolled').length, reg, drop, rate: reg ? drop / reg : 0,
      acts: sum(acts.filter((a) => a.location === l.id), countTotal), last,
      stale: !last || (new Date(t0).getTime() - new Date(last).getTime()) / 864e5 > 30,
    };
  });
  const locColumns: Column<LocRow>[] = [
    { key: 'name', label: 'School / Centre', render: (r) => <><strong>{r.name}</strong><span className="cell-sub">{r.block}</span></> },
    { key: 'program', label: 'Program', value: (r) => db.program(r.program)?.name, render: (r) => <ProgramChip id={r.program} /> },
    { key: 'active', label: 'Active', align: 'num' },
    { key: 'drop', label: 'Dropouts', align: 'num' },
    { key: 'rate', label: 'Dropout rate', align: 'num', render: (r) => (r.reg ? <span className={`rate ${r.rate >= 0.25 ? 'high' : ''}`}>{Math.round(r.rate * 100)}%</span> : <span className="muted">—</span>) },
    { key: 'acts', label: 'Activities', align: 'num', render: (r) => num(r.acts) },
    { key: 'last', label: 'Last visit', render: (r) => (r.last
      ? <><span style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.last)}</span>{r.stale && <> <span className="badge warn plain">30+ days</span></>}</>
      : <span className="badge warn plain">Never</span>) },
  ];
  const locTable = useDataTable<LocRow>({ rows: locRows, columns: locColumns, pageSize: 8, defaultSort: { key: 'acts', dir: 'desc' } });

  /* ---------- needs attention ---------- */
  const attention: AttnItem[] = [];
  const sub = actsAll.filter((a) => a.status === 'Submitted').length;
  const draft = actsAll.filter((a) => a.status === 'Draft').length;
  if (auth.can('activities')) {
    attention.push({ tone: 'info', ic: 'activities', t: 'Awaiting verification', s: 'Submitted activity entries', n: sub, to: href('activities', { status: 'Submitted' }) });
    if (draft) attention.push({ tone: 'warn', ic: 'edit', t: 'Draft entries', s: 'Saved but not submitted', n: draft, to: href('activities', { status: 'Draft' }) });
  }
  const high = locRows.filter((r) => r.reg >= 4 && r.rate >= 0.25).length;
  if (auth.can('beneficiaries')) attention.push({ tone: 'bad', ic: 'alert', t: 'High-dropout centres', s: '25%+ of registered have dropped out', n: high, to: href('beneficiaries', { status: 'Dropout' }) });
  attention.push({ tone: 'warn', ic: 'pin', t: 'Not visited in 30 days', s: 'No session reflection logged', n: locRows.filter((r) => r.stale).length, to: auth.can('schools') ? href('schools') : null });
  if (auth.can('reflections')) attention.push({ tone: 'warn', ic: 'reflections', t: 'Follow-ups pending', s: 'Flagged in session reflections', n: reflAll.filter((r) => r.followUp === 'Yes').length, to: href('reflections', { followUp: 'Yes' }) });
  if (auth.can('donors')) {
    const due = auth.scoped('grants').filter((g) => g.status === 'Active' && g.nextReport && (new Date(g.nextReport).getTime() - Date.now()) / 864e5 <= 30).length;
    attention.push({ tone: 'info', ic: 'donors', t: 'Donor reports due', s: 'Within the next 30 days', n: due, to: href('donors', { tab: 'grants' }) });
  }

  /* ---------- recent reflections ---------- */
  const recent = refl.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);

  /* ---------- header ---------- */
  const h = new Date().getHours();
  const greeting = `Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}, ${(me?.name || '').split(' ')[0]}`;
  const scopeText = program ? db.program(program)?.full ?? '' : progs.length > 1 && progs.length === auth.programIds().length ? 'all programs' : progs.map((p) => p.name).join(', ');
  const greetingSub = `Here's how ${scopeText}${block ? ` in ${block}` : ''} ${program ? 'is' : 'are'} doing · ${periodLabel}`;

  const reset = () => { setProgram(progs.length === 1 ? progs[0].id : ''); setRange({ ...DEFAULT_RANGE }); setBlock(''); };

  /* ---------- export ---------- */
  const locExportBase: ExportColumn<LocRow>[] = [
    { label: 'School / Centre', value: (r) => r.name }, { label: 'Program', value: (r) => db.program(r.program)?.name },
  ];
  const onExcel = () => {
    exportExcel<unknown>(`Dashboard ${periodLabel}`, [
      { name: 'Summary', title: `Dashboard summary — ${periodLabel}`, columns: [{ label: 'Indicator', value: (r) => (r as DashKpi).label }, { label: 'Value', value: (r) => (r as DashKpi).value }, { label: 'Notes', value: (r) => (r as DashKpi).metaText }], rows: kpis },
      { name: 'Monthly trend', columns: [{ label: 'Month', value: (r) => (r as TrendRow).month }, ...ps.map((p) => ({ label: p.name, value: (r: unknown) => (r as TrendRow)[p.id] }))], rows: trendRows },
      { name: 'Beneficiary status', columns: [{ label: 'Status', key: 'status' }, { label: 'Beneficiaries', key: 'n' }], rows: statusRows },
      { name: 'Activity breakdown', columns: [{ label: 'Indicator / Program', key: 'label' }, { label: 'Total', key: 'n' }], rows: indicatorRows },
      { name: 'Facilitators', columns: [{ label: 'Facilitator', key: 'label' }, { label: 'Entries', key: 'entries' }, { label: 'Activities', key: 'n' }], rows: facRows },
      { name: 'Location summary', columns: [
        ...(locExportBase as ExportColumn<unknown>[]), { label: 'Block', key: 'block' }, { label: 'Registered', key: 'reg' }, { label: 'Active', key: 'active' }, { label: 'Dropouts', key: 'drop' },
        { label: 'Dropout rate %', value: (r) => Math.round((r as LocRow).rate * 100) }, { label: 'Activities', key: 'acts' }, { label: 'Last visit', key: 'last' },
      ], rows: locTable.filtered },
    ]);
    db.log('Exported', 'dashboard', '—', `Dashboard Excel (${periodLabel})`);
  };
  const onPdf = () => {
    const sections: PdfSection<unknown>[] = [{ heading: 'Key indicators', kpis: kpis.map((x) => ({ label: x.label, value: x.value })) }];
    const img = trendRef.current?.image();
    if (img && trendRef.current) sections.push({ heading: 'Monthly activities by program', image: img, ratio: trendRef.current.ratio() });
    sections.push({ heading: 'Monthly trend (table)', columns: [{ label: 'Month', value: (r) => (r as TrendRow).month }, ...ps.map((p) => ({ label: p.name, value: (r: unknown) => num((r as TrendRow)[p.id]) }))], rows: trendRows });
    sections.push({ heading: 'Activity breakdown', columns: [{ label: 'Indicator / Program', key: 'label' }, { label: 'Total', value: (r) => num((r as LabelRow).n) }], rows: indicatorRows });
    sections.push({ heading: 'Top facilitators', columns: [{ label: 'Facilitator', key: 'label' }, { label: 'Entries', key: 'entries' }, { label: 'Activities', value: (r) => num((r as FacRow).n) }], rows: facRows });
    sections.push({ heading: 'Location summary', columns: [
      ...(locExportBase as ExportColumn<unknown>[]), { label: 'Active', key: 'active' }, { label: 'Dropouts', key: 'drop' },
      { label: 'Dropout %', value: (r) => ((r as LocRow).reg ? Math.round((r as LocRow).rate * 100) + '%' : '—') }, { label: 'Activities', key: 'acts' }, { label: 'Last visit', value: (r) => fmtDate((r as LocRow).last) },
    ], rows: locTable.filtered });
    exportPdf({ title: 'Program Dashboard', subtitle: `${program ? db.program(program)?.full ?? '' : 'All programs'}${block ? ' · ' + block : ''} · ${periodLabel}`, sections, filename: 'Dashboard' });
    db.log('Exported', 'dashboard', '—', `Dashboard PDF (${periodLabel})`);
  };

  const actions = (
    <>
      {auth.can('dashboard', 'export') && <ExportButton label="Export dashboard" onExcel={onExcel} onPdf={onPdf} onPrint={() => window.print()} />}
      {auth.can('reports') && <Link className="btn btn-primary" to={href('reports')}><Icon name="reports" />Reports</Link>}
    </>
  );

  const rangeSub = R.preset === 'all' ? 'All time' : R.span;

  return (
    <>
      <PageHead title={greeting} sub={greetingSub} actions={actions} />

      <div className="card filters-bar" id="filters">
        <label htmlFor="f-program">Program</label>
        <select className="select" id="f-program" value={program}
          onChange={(e) => (PROGRAM_DASHBOARDS[e.target.value] ? setParams({ program: e.target.value }) : setProgram(e.target.value))}>
          {progs.length > 1 && <option value="">All programs</option>}
          {progs.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.id}){PROGRAM_DASHBOARDS[p.id] ? ' — opens its dashboard' : ''}</option>)}
        </select>
        <span id="f-range"><DateRangePicker value={range} label="Period" onChange={setRange} /></span>
        <label htmlFor="f-block">Block</label>
        <select className="select" id="f-block" value={block} onChange={(e) => setBlock(e.target.value)}>
          <option value="">All blocks</option>
          {blocks.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <span className="grow" />
        <button className="btn btn-ghost btn-sm" id="f-reset" onClick={reset}>Reset filters</button>
      </div>

      <div className="kpis" id="kpis"><KpiTiles items={kpis} /></div>

      <div className="grid grid-12 dash-row">
        <ChartCard
          ref={trendRef} className="span-8" title="Activities over time by program" height="tall"
          sub={`Sum of activity counts per ${UNIT_WORD[buckets.unit]} · ${rangeSub}`}
          build={() => ({ type: 'line', data: { labels: trendRows.map((r) => r.month), datasets: ps.map((p) => ({ label: p.name, data: trendRows.map((r) => r[p.id]), borderColor: series(p.slot), backgroundColor: series(p.slot) })) } })}
          table={() => ({ columns: [{ key: 'month', label: UNIT_LABEL[buckets.unit] }, ...ps.map((p) => ({ key: p.id, label: p.name, num: true }))], rows: trendRows })}
        />
        <ChartCard
          className="span-4" title="Beneficiary status" height="tall" sub="Current status of all registered beneficiaries (not date-filtered)"
          build={() => ({ type: 'bar', horizontal: true, data: { labels: STATUSES, datasets: [{ label: 'Beneficiaries', data: statusRows.map((r) => r.n), backgroundColor: css('--brand') }] } })}
          table={() => ({ columns: [{ key: 'status', label: 'Status' }, { key: 'n', label: 'Beneficiaries', num: true }], rows: statusRows })}
        />
      </div>
      <div className="grid grid-12 dash-row">
        <ChartCard
          className="span-6" title="Activity breakdown" height="tall" sub={`Indicator totals · ${R.text}`}
          build={() => ({ type: 'bar', horizontal: true, data: { labels: indicatorRows.map((x) => (x.label.length > 30 ? x.label.slice(0, 29) + '…' : x.label)), datasets: [{ label: 'Total', data: indicatorRows.map((x) => x.n), backgroundColor: indicatorRows.map((x) => x.color) }] } })}
          table={() => ({ columns: [{ key: 'label', label: 'Indicator / Program' }, { key: 'n', label: 'Total', num: true }], rows: indicatorRows })}
        />
        <ChartCard
          className="span-6" title="Top facilitators" height="tall" sub={`Activities conducted · ${R.text}`}
          build={() => ({ type: 'bar', horizontal: true, data: { labels: facRows.map((x) => x.label), datasets: [{ label: 'Activities', data: facRows.map((x) => x.n), backgroundColor: css('--brand') }] } })}
          table={() => ({ columns: [{ key: 'label', label: 'Facilitator' }, { key: 'entries', label: 'Entries', num: true }, { key: 'n', label: 'Activities', num: true }], rows: facRows })}
        />
      </div>
      <div className="grid grid-12 dash-row">
        <div className="card span-8">
          <div className="card-head"><div><h2>Location summary</h2><div className="sub">Beneficiaries, dropouts and activity by school / centre</div></div></div>
          <div id="loc-table" style={{ marginTop: 8 }}>
            <DataTable table={locTable} searchPlaceholder="Search locations…" onRowClick={auth.can('schools') ? (r) => navigate(href('schools', { id: r.id })) : undefined} />
          </div>
        </div>
        <div className="card span-4" id="attention">
          <div className="card-head"><div><h2>Needs attention</h2><div className="sub">Items to act on across your programs</div></div></div>
          <div className="card-body">
            <ul className="attn-list">
              {attention.map((i) => {
                const inner = <><span className={`ai ${i.tone}`}><Icon name={i.ic} /></span><span><strong>{i.t}</strong><small>{i.s}</small></span><span className="n">{i.n}</span></>;
                return <li key={i.t}>{i.to ? <Link to={i.to}>{inner}</Link> : <a href="#" onClick={(e) => e.preventDefault()}>{inner}</a>}</li>;
              })}
            </ul>
          </div>
        </div>
      </div>
      {auth.can('reflections') && (
        <div className="card dash-row" id="recent">
          <div className="card-head"><div><h2>Latest from the field</h2><div className="sub">Most recent session reflections · {periodLabel}</div></div><Link className="btn btn-sm" to={href('reflections')}>View all</Link></div>
          <div className="card-body">
            <div className="recent-grid">
              {recent.length ? recent.map((r) => (
                <Link key={r.id} className="recent-item" to={href('reflections', { id: r.id })} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="top"><strong>{db.locationName(r.location)}</strong><Badge status={r.condition} /></div>
                  <p>{r.happened}</p>
                  <small>{r.facilitator} · {fmtDate(r.date)} · {r.students} students</small>
                </Link>
              )) : <p className="muted">No reflections in this period.</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
