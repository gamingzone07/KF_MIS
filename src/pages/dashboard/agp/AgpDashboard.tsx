/* ==========================================================================
   AGP (Adolescent Girls Program) dashboard — per the "AGP MIS — Requirements Specification":
   - Filters: Financial Year, Month, Village, Facilitator
   - 12 KPIs, shown as a scorecard in three themes (KPI_GROUPS): total for the filters,
     change vs the same months last FY, and a month-by-month sparkline
   - Reporting status: which months / centres have submitted their monthly entry
   - Trends: one KPI month by month (vs last FY) and by village
   - Summary tables (Monthly Apr–Mar / Village-wise / Facilitator-wise) with TOTAL rows
   Every KPI and table row opens a drill-down panel (AgpDetails.tsx).
   Source: monthly village entries (Field Activities, program AGP) — one number per KPI.
   ========================================================================== */
import { Link, useSearchParams } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import { db, useDb } from '@/store/db';
import { auth, useAuth } from '@/store/auth';
import { MONTHS, MONTHS_FULL, num, today, uniq } from '@/lib/util';
import { fyLabel, resolveRange } from '@/lib/dateRange';
import { exportExcel, exportPdf, type ExportColumn } from '@/lib/export';
import { href } from '@/config/nav';
import { ChartCard } from '@/components/charts/ChartCard';
import { css, series } from '@/components/charts/chartSetup';
import { ExportButton } from '@/components/ui/ExportButton';
import { Icon } from '@/components/ui/Icon';
import { PageHead } from '@/components/ui/display';
import type { Indicator } from '@/types/models';
import {
  FY_MONTHS, KPI_GROUPS, KPI_META, PROGRAM, REAL_KPIS, agpEntries, filterEntries, filterText as describe, fyOf, monthOf,
  orderedIndicators, totalsOf, yearOfMonth, type AgpFilters, type Totals,
} from './agpUtil';
import { openFacilitatorDetail, openKpiDetail, openMonthDetail, openVillageDetail, type FilterActions } from './AgpDetails';
import { AgpRegistry } from './AgpRegistry';
import { ProgramStructure } from './ProgramStructure';
import { Section, StatusItem } from './AgpUi';
import './agp.css';

type View = 'kpis' | 'registry';

/** AGP dashboard with two views: the 12 monthly KPIs (MIS spec) and the girls registry. ?view=registry selects the second. */
export function AgpDashboard({ canSwitch }: { canSwitch: boolean }) {
  const [params, setParams] = useSearchParams();
  const view: View = params.get('view') === 'registry' ? 'registry' : 'kpis';
  const go = (v: View) => setParams(v === 'registry' ? { program: PROGRAM, view: v } : { program: PROGRAM });
  const girls = auth.scoped('beneficiaries').filter((b) => b.program === PROGRAM).length;
  const tabs = (
    <>
      <div className="tabs" role="tablist">
        <button className={`tab ${view === 'kpis' ? 'active' : ''}`} role="tab" aria-selected={view === 'kpis'} onClick={() => go('kpis')}>
          <Icon name="chart" />Monthly KPIs<span className="count">12</span>
        </button>
        <button className={`tab ${view === 'registry' ? 'active' : ''}`} role="tab" aria-selected={view === 'registry'} onClick={() => go('registry')}>
          <Icon name="beneficiaries" />Girls registry<span className="count">{num(girls)}</span>
        </button>
      </div>
    </>
  );
  if (view === 'registry') {
    return (
      <div className="agp-dash">
        <PageHead title="AGP Dashboard" sub={<>Adolescent Girls Program · {db.program(PROGRAM)?.district ?? 'Gaya'} · girls’ registry</>}
          actions={auth.can('beneficiaries', 'create') && <Link className="btn btn-primary" to={href('beneficiaries', { program: PROGRAM, new: '1' })}><Icon name="plus" />Register student</Link>} />
        {tabs}
        <AgpRegistry />
      </div>
    );
  }
  return <AgpKpiView canSwitch={canSwitch} tabs={<>{tabs}<ProgramStructure /></>} />;
}

type TableView = 'month' | 'village' | 'facilitator';

function AgpKpiView({ canSwitch, tabs }: { canSwitch: boolean; tabs: ReactNode }) {
  useDb();
  useAuth();
  const [, setParams] = useSearchParams();
  const program = db.program(PROGRAM);

  const entries = agpEntries();
  const centres = auth.scoped('schools').filter((s) => s.program === PROGRAM);
  const currentFy = fyOf(resolveRange({ preset: 'fy' }).from || '2026-04-01');
  const fys = uniq([currentFy, ...entries.map((a) => fyOf(a.date))]).sort((a, b) => b - a);

  const [fy, setFy] = useState(currentFy);
  const [month, setMonth] = useState(0); // 0 = all months
  const [village, setVillage] = useState('');
  const [facilitator, setFacilitator] = useState('');
  const [focus, setFocus] = useState('enrollment'); // KPI shown in the trend charts
  const [tableView, setTableView] = useState<TableView>('month');
  const dirty = fy !== currentFy || !!month || !!village || !!facilitator;
  const reset = () => { setFy(currentFy); setMonth(0); setVillage(''); setFacilitator(''); };
  const f: AgpFilters = { fy, month, village, facilitator };
  const act: FilterActions = { setMonth, setVillage, setFacilitator };

  if (!program) return <div className="card denied"><Icon name="info" /><h2>AGP program not found</h2></div>;
  const inds = orderedIndicators(program.indicators);
  const indOf = (k: string) => inds.find((i) => i.key === k);
  const focusInd = indOf(focus) ?? inds[0];
  const facilitators = uniq(entries.map((a) => a.facilitator)).sort();

  /* ---- filtered sets (each table follows the filters the spec lists for it) ---- */
  const cardSet = filterEntries(entries, f);
  const monthlySet = filterEntries(entries, f, ['month']);
  const periodSet = filterEntries(entries, f, ['village', 'facilitator']);
  const cardTotals = totalsOf(inds, cardSet);

  // compare like with like: the same months of the previous FY that have entries this FY
  const monthsWithData = new Set(filterEntries(entries, f, ['month', 'village', 'facilitator']).map((a) => monthOf(a.date)));
  const prevSet = entries.filter((a) => fyOf(a.date) === fy - 1 && (month ? monthOf(a.date) === month : monthsWithData.has(monthOf(a.date)))
    && (!village || a.location === village) && (!facilitator || a.facilitator === facilitator));
  const prevTotals = totalsOf(inds, prevSet);
  const prevLabel = month || monthsWithData.size === 12 ? fyLabel(fy - 1) : `the same months of ${fyLabel(fy - 1)}`;

  const monthRows = FY_MONTHS.map((m) => {
    const list = monthlySet.filter((a) => monthOf(a.date) === m);
    return { label: `${MONTHS[m - 1]} ${yearOfMonth(fy, m)}`, m, reported: list.length > 0, totals: totalsOf(inds, list) };
  });
  const prevMonthTotals = FY_MONTHS.map((m) => totalsOf(inds, entries.filter((a) => fyOf(a.date) === fy - 1 && monthOf(a.date) === m
    && (!village || a.location === village) && (!facilitator || a.facilitator === facilitator))));
  const villageRows = centres
    .map((c) => ({ label: c.name, id: c.id, code: c.code, totals: totalsOf(inds, periodSet.filter((a) => a.location === c.id)) }))
    .filter((r) => r.id === village || centres.find((c) => c.id === r.id)?.status === 'Active' || Object.values(r.totals).some(Boolean));
  const facRows = uniq(periodSet.map((a) => a.facilitator)).sort()
    .map((name) => ({ label: name, villages: uniq(periodSet.filter((a) => a.facilitator === name).map((a) => db.locationName(a.location))), totals: totalsOf(inds, periodSet.filter((a) => a.facilitator === name)) }));

  /* ---- reporting status: elapsed months, last reported month, centres that reported ---- */
  const nowKey = today().slice(0, 7);
  const ymKey = (m: number) => `${yearOfMonth(fy, m)}-${String(m).padStart(2, '0')}`;
  const elapsed = FY_MONTHS.filter((m) => ymKey(m) < nowKey); // completed months (the current month is not due yet)
  const reported = monthRows.filter((r) => r.reported).map((r) => r.m);
  const lastIdx = Math.max(-1, ...reported.map((m) => FY_MONTHS.indexOf(m)));
  const lastMonth = lastIdx >= 0 ? FY_MONTHS[lastIdx] : 0;
  const pending = elapsed.filter((m) => !reported.includes(m));
  const statusMonth = month || lastMonth;
  const expected = centres.filter((c) => c.status === 'Active' && (!village || c.id === village));
  const reportedCentres = statusMonth ? uniq(entries.filter((a) => fyOf(a.date) === fy && monthOf(a.date) === statusMonth && expected.some((c) => c.id === a.location)
    && (!facilitator || a.facilitator === facilitator)).map((a) => a.location)) : [];
  const expectedCount = facilitator ? uniq(entries.filter((a) => fyOf(a.date) === fy && a.facilitator === facilitator && expected.some((c) => c.id === a.location)).map((a) => a.location)).length : expected.length;
  const sparkUpto = month ? FY_MONTHS.indexOf(month) : lastIdx;

  /* ---- labels ---- */
  const monthText = month ? `${MONTHS_FULL[month - 1]} ${yearOfMonth(fy, month)}` : 'all months';
  const villageText = village ? db.locationName(village) : 'all villages';
  const facText = facilitator || 'all facilitators';
  const filterText = describe(f);
  const mShort = (m: number) => `${MONTHS[m - 1]} ${yearOfMonth(fy, m)}`;

  /* ---- export ---- */
  const kpiCols = <T extends { totals: Totals }>(): ExportColumn<T>[] => inds.map((i) => ({ label: i.label, value: (r: T) => r.totals[i.key] }));
  const withTotal = <T extends { label: string; totals: Totals }>(rows: T[]) =>
    [...rows, { label: 'TOTAL', totals: Object.fromEntries(inds.map((i) => [i.key, rows.reduce((s, x) => s + x.totals[i.key], 0)])) } as T];
  type Row = { label: string; totals: Totals };
  const labelCol = (label: string): ExportColumn<Row> => ({ label, value: (r) => r.label });
  const tables = () => [
    { name: 'Monthly summary', title: `Monthly Performance Summary — ${fyLabel(fy)} · ${villageText} · ${facText}`, columns: [labelCol('Month'), ...kpiCols<Row>()], rows: withTotal<Row>(monthRows) },
    { name: 'Village-wise', title: `Village-wise summary — ${fyLabel(fy)} · ${monthText}`, columns: [labelCol('Village'), ...kpiCols<Row>()], rows: withTotal<Row>(villageRows) },
    { name: 'Facilitator-wise', title: `Facilitator-wise summary — ${fyLabel(fy)} · ${monthText}`, columns: [labelCol('Facilitator'), ...kpiCols<Row>()], rows: withTotal<Row>(facRows) },
  ];
  const onExcel = () => {
    const kpiSheet = { name: 'KPI totals', title: `AGP KPI totals — ${filterText}`, columns: [labelCol('KPI'), { label: 'Total', value: (r: Row) => r.totals.v }], rows: inds.map((i) => ({ label: i.label, totals: { v: cardTotals[i.key] } })) };
    exportExcel(`AGP Dashboard ${fyLabel(fy)}`, [kpiSheet, ...tables()]);
    db.log('Exported', 'dashboard', '—', `AGP dashboard (Excel) — ${filterText}`);
  };
  const onPdf = () => {
    exportPdf<Row>({
      title: 'AGP Dashboard — Adolescent Girls Program', subtitle: filterText, orientation: 'landscape', filename: `AGP Dashboard ${fyLabel(fy)}`,
      sections: [
        ...KPI_GROUPS.map((g, n) => ({ heading: n === 0 ? 'KPI totals' : undefined, kpis: g.keys.map(indOf).filter(Boolean).map((i) => ({ label: i!.label, value: num(cardTotals[i!.key]) })) })),
        ...tables().map((s) => ({ heading: s.title, columns: [s.columns[0], ...inds.map((i) => ({ label: KPI_META[i.key]?.short ?? i.label, value: (r: Row) => r.totals[i.key] }))], rows: s.rows })),
      ],
    });
    db.log('Exported', 'dashboard', '—', `AGP dashboard (PDF) — ${filterText}`);
  };

  /* ---- trend charts for the focus KPI ---- */
  const trendChart = () => ({
    type: 'bar' as const,
    data: {
      labels: FY_MONTHS.map((m) => MONTHS[m - 1]),
      datasets: [
        { label: fyLabel(fy), backgroundColor: series(1), data: monthRows.map((r) => (r.reported ? r.totals[focusInd.key] : null)), order: 2 },
        { type: 'line', label: fyLabel(fy - 1), data: prevMonthTotals.map((t) => t[focusInd.key]), borderColor: css('--ink-3'), backgroundColor: css('--ink-3'),
          borderWidth: 2, borderDash: [4, 4], pointRadius: 3, tension: 0.25, order: 1 },
      ],
    },
  });
  const villageSorted = [...villageRows].sort((a, b) => b.totals[focusInd.key] - a.totals[focusInd.key]);
  const villageChart = () => ({
    type: 'bar' as const, horizontal: true, hideLegend: true,
    data: { labels: villageSorted.map((r) => r.label), datasets: [{ label: focusInd.label, backgroundColor: villageSorted.map((r) => (village && r.id !== village ? css('--surface-3') : series(1))), data: villageSorted.map((r) => r.totals[focusInd.key]) }] },
  });

  const actions = (
    <>
      {auth.can('dashboard', 'export') && <ExportButton onExcel={onExcel} onPdf={onPdf} onPrint={() => window.print()} />}
      {auth.can('beneficiaries', 'create') && <Link className="btn" to={href('beneficiaries', { program: PROGRAM, new: '1' })}><Icon name="plus" />Register student</Link>}
      {auth.can('activities', 'create') && <Link className="btn btn-primary" to={href('activities', { program: PROGRAM })}><Icon name="plus" />Monthly entry</Link>}
    </>
  );

  const tableRows: SummaryRow[] = tableView === 'month'
    ? monthRows.map((r) => ({ key: String(r.m), label: r.label, empty: !r.reported, sub: r.reported ? undefined : ymKey(r.m) < nowKey ? 'not reported' : ymKey(r.m) === nowKey ? 'in progress' : 'upcoming', totals: r.totals, on: r.m === month, onClick: () => openMonthDetail(r.m, f, act) }))
    : tableView === 'village'
      ? villageRows.map((r) => ({ key: r.id, label: r.label, code: r.code, totals: r.totals, on: r.id === village, onClick: () => openVillageDetail(r.id, f, act) }))
      : facRows.map((r) => ({ key: r.label, label: r.label, sub: r.villages.join(', '), totals: r.totals, on: r.label === facilitator, onClick: () => openFacilitatorDetail(r.label, f, act) }));
  const tableMeta: Record<TableView, { first: string; sub: string }> = {
    month: { first: 'Month', sub: `${fyLabel(fy)} · April to March · ${villageText} · ${facText}` },
    village: { first: 'Village / centre', sub: `${fyLabel(fy)} · ${monthText} · all villages` },
    facilitator: { first: 'Facilitator', sub: `${fyLabel(fy)} · ${monthText} · all facilitators` },
  };

  return (
    <div className="agp-dash">
      <PageHead title="AGP Dashboard" sub={<>Adolescent Girls Program · {program.district} · <strong>{filterText}</strong></>} actions={actions} />
      {tabs}

      <div className="card filters-bar agp-filters no-print">
        <span className="agp-filters-title"><Icon name="filter" />Filters</span>
        {canSwitch && (
          <label className="agp-field"><span>Program</span>
            <select className="select" value={PROGRAM} onChange={(e) => setParams(e.target.value ? { program: e.target.value } : {})}>
              <option value="">All programs</option>
              {auth.programs().map((p) => <option key={p.id} value={p.id}>{p.name} ({p.id})</option>)}
            </select>
          </label>
        )}
        <label className="agp-field"><span>Financial year</span>
          <select className="select" value={fy} onChange={(e) => setFy(+e.target.value)}>
            {fys.map((y) => <option key={y} value={y}>{fyLabel(y)}</option>)}
          </select>
        </label>
        <label className="agp-field"><span>Month</span>
          <select className="select" value={month} onChange={(e) => setMonth(+e.target.value)}>
            <option value={0}>All months</option>
            {FY_MONTHS.map((m) => <option key={m} value={m}>{mShort(m)}</option>)}
          </select>
        </label>
        <label className="agp-field"><span>Village</span>
          <select className="select" value={village} onChange={(e) => setVillage(e.target.value)}>
            <option value="">All villages</option>
            {centres.map((c) => <option key={c.id} value={c.id}>{c.code ? `${c.name} (${c.code})` : c.name}</option>)}
          </select>
        </label>
        <label className="agp-field"><span>Facilitator</span>
          <select className="select" value={facilitator} onChange={(e) => setFacilitator(e.target.value)}>
            <option value="">All facilitators</option>
            {facilitators.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <span className="grow" />
        {dirty && <button className="btn btn-ghost btn-sm" onClick={reset}><Icon name="refresh" />Reset</button>}
      </div>

      {/* reporting status */}
      <div className="agp-status">
        <StatusItem icon="calendar" label="Reporting period" value={fyLabel(fy)}
          note={`${reported.length} of ${elapsed.length || 12} completed month${elapsed.length === 1 ? "" : "s"} reported`} />
        <StatusItem icon="checkCircle" label={month ? 'Selected month' : 'Latest month reported'} value={statusMonth ? mShort(statusMonth) : '—'}
          note={statusMonth ? `${reportedCentres.length} of ${expectedCount} centres submitted` : 'No entries yet'}
          tone={statusMonth && reportedCentres.length < expectedCount ? 'warn' : 'good'} />
        <StatusItem icon={pending.length ? 'alert' : 'check'} label="Pending monthly entries"
          value={pending.length ? `${pending.length} month${pending.length === 1 ? '' : 's'}` : 'Up to date'}
          note={pending.length ? pending.map(mShort).join(', ') : 'Every elapsed month has entries'} tone={pending.length ? 'warn' : 'good'}
          action={pending.length > 0 && auth.can('activities', 'create') ? <Link to={href('activities', { program: PROGRAM })}>Add entries</Link> : undefined} />
      </div>

      <Section n={1} title="Key performance indicators" sub={<>Totals for {filterText} · change vs {prevLabel} · line shows April → March</>}
        right={<span className="agp-legend"><span className="agp-src">Registry</span> real data · other KPIs sample until entries are added</span>}>
        <div className="agp-groups">
          {KPI_GROUPS.map((g) => (
            <div key={g.id} className="card agp-kgroup">
              <div className="agp-group-head">
                <span className="kpi-icon"><Icon name={g.icon} /></span>
                <div><h3>{g.title}</h3><small>{g.sub}</small></div>
              </div>
              <div className="agp-metrics">
                {g.keys.map(indOf).filter((i): i is Indicator => !!i).map((i) => (
                  <Metric key={i.key} ind={i} value={cardTotals[i.key]} prev={prevTotals[i.key]}
                    trend={monthRows.map((r) => r.totals[i.key])} upto={sparkUpto} sel={month ? FY_MONTHS.indexOf(month) : -1}
                    onOpen={() => openKpiDetail(i, f, act)} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section n={2} title="Trends" sub={`${focusInd.label} · ${villageText} · ${facText}`}
        right={(
          <label className="agp-field agp-field-inline"><span>Indicator</span>
            <select className="select" value={focusInd.key} onChange={(e) => setFocus(e.target.value)}>
              {KPI_GROUPS.map((g) => (
                <optgroup key={g.id} label={g.title}>
                  {g.keys.map(indOf).filter(Boolean).map((i) => <option key={i!.key} value={i!.key}>{i!.label}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        )}>
        <div className="grid grid-12 dash-row">
          <div className="span-7">
            <ChartCard title="Month by month" sub={`${fyLabel(fy)} (bars) vs ${fyLabel(fy - 1)} (dashed line)`} module="dashboard" build={trendChart}
              table={() => ({ columns: [{ key: 'm', label: 'Month' }, { key: 'c', label: fyLabel(fy), num: true }, { key: 'p', label: fyLabel(fy - 1), num: true }],
                rows: monthRows.map((r, n) => ({ m: r.label, c: r.reported ? r.totals[focusInd.key] : '', p: prevMonthTotals[n][focusInd.key] })) })} />
          </div>
          <div className="span-5">
            <ChartCard title="By village" sub={`${fyLabel(fy)} · ${monthText}`} module="dashboard" build={villageChart}
              table={() => ({ columns: [{ key: 'v', label: 'Village' }, { key: 'n', label: focusInd.label, num: true }], rows: villageSorted.map((r) => ({ v: r.label, n: r.totals[focusInd.key] })) })} />
          </div>
        </div>
      </Section>

      <Section n={3} title="Summary tables" sub={`${tableMeta[tableView].sub} · darker cells = higher values · click a row for details`}
        right={(
          <div className="seg" role="tablist" aria-label="Summary table">
            {([['month', 'Monthly'], ['village', 'Village-wise'], ['facilitator', 'Facilitator-wise']] as [TableView, string][]).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tableView === k} className={tableView === k ? 'active' : ''} onClick={() => setTableView(k)}>{label}</button>
            ))}
          </div>
        )}>
        <SummaryTable firstCol={tableMeta[tableView].first} inds={inds} rows={tableRows} />
      </Section>
    </div>
  );
}

/** One KPI in the scorecard: total, change vs last FY, April→March sparkline. */
function Metric({ ind, value, prev, trend, upto, sel, onOpen }: { ind: Indicator; value: number; prev: number; trend: number[]; upto: number; sel: number; onOpen: () => void }) {
  const delta = prev ? Math.round(((value - prev) / prev) * 100) : null;
  return (
    <button type="button" className="agp-metric" onClick={onOpen} title={`${ind.label} — click for details`}>
      <span className="agp-metric-label">{ind.label}</span>
      <span className="agp-metric-row">
        <b className="agp-metric-value">{num(value)}</b>
        <Spark values={trend} upto={upto} sel={sel} />
      </span>
      <span className="agp-metric-foot">
        {delta !== null
          ? <span className={`agp-delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}`}>{delta > 0 ? '▲' : delta < 0 ? '▼' : '■'} {Math.abs(delta)}%</span>
          : <span className="agp-delta">{value ? 'new' : '—'}</span>}
        {REAL_KPIS.has(ind.key) && <span className="agp-src">Registry</span>}
        <Icon name="chevronRight" />
      </span>
    </button>
  );
}

/** Tiny April→March line; stops at the last reported month, dot on the selected month. */
function Spark({ values, upto, sel }: { values: number[]; upto: number; sel: number }) {
  const w = 72, h = 26;
  const pts = values.slice(0, upto + 1);
  if (pts.length < 2) return <svg className="agp-spark" viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><line x1="2" x2={w - 2} y1={h - 2} y2={h - 2} className="base" /></svg>;
  const max = Math.max(1, ...pts);
  const x = (i: number) => 2 + (i / (values.length - 1)) * (w - 4);
  const y = (v: number) => h - 3 - (v / max) * (h - 6);
  const end = sel >= 0 && sel <= upto ? sel : pts.length - 1;
  return (
    <svg className="agp-spark" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <line x1="2" x2={w - 2} y1={h - 2} y2={h - 2} className="base" />
      <polyline points={pts.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
      <circle cx={x(end)} cy={y(pts[end])} r="2.6" />
    </svg>
  );
}

interface SummaryRow { key: string; label: string; code?: string; sub?: string; empty?: boolean; totals: Totals; on?: boolean; onClick?: () => void }

function SummaryTable({ firstCol, inds, rows }: { firstCol: string; inds: Indicator[]; rows: SummaryRow[] }) {
  const grand = Object.fromEntries(inds.map((i) => [i.key, rows.reduce((s, r) => s + (r.totals[i.key] || 0), 0)]));
  const max = Object.fromEntries(inds.map((i) => [i.key, Math.max(0, ...rows.map((r) => r.totals[i.key] || 0))]));
  const groupStart = new Set(KPI_GROUPS.map((g) => g.keys.find((k) => inds.some((i) => i.key === k))));
  const heat = (k: string, v: number) => (v && max[k] ? { background: `color-mix(in srgb, var(--series-1) ${Math.round(6 + (v / max[k]) * 30)}%, transparent)` } : undefined);
  return (
    <div className="card agp-table">
      <div className="table-wrap">
        <table className="table compact">
          <thead>
            <tr className="agp-grp-row">
              <th className="agp-first" rowSpan={2}>{firstCol}</th>
              {KPI_GROUPS.map((g) => {
                const n = g.keys.filter((k) => inds.some((i) => i.key === k)).length;
                return n ? <th key={g.id} colSpan={n} className="agp-grp">{g.title}</th> : null;
              })}
            </tr>
            <tr>
              {inds.map((i) => <th key={i.key} className={`num ${groupStart.has(i.key) ? 'agp-gs' : ''}`} title={i.label}>{KPI_META[i.key]?.short ?? i.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.length ? rows.map((r) => (
              <tr key={r.key} className={`${r.on ? 'selected' : ''} ${r.onClick ? 'clickable' : ''} ${r.empty ? 'agp-empty' : ''}`} onClick={r.onClick}>
                <td className="agp-first">
                  {r.code && <span className="agp-roll agp-code">{r.code}</span>}{r.label}
                  {r.sub ? <span className="cell-sub">{r.sub}</span> : null}
                </td>
                {inds.map((i) => (
                  <td key={i.key} className={`num ${groupStart.has(i.key) ? 'agp-gs' : ''} ${r.totals[i.key] ? '' : 'zero'}`} style={r.empty ? undefined : heat(i.key, r.totals[i.key])}>
                    {r.empty ? '—' : num(r.totals[i.key])}
                  </td>
                ))}
              </tr>
            )) : (
              <tr><td colSpan={inds.length + 1}><div className="empty"><Icon name="search" /><strong>No entries for these filters</strong></div></td></tr>
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr>
                <td className="agp-first">TOTAL</td>
                {inds.map((i) => <td key={i.key} className={`num ${groupStart.has(i.key) ? 'agp-gs' : ''}`}>{num(grand[i.key])}</td>)}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

