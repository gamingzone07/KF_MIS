/* ==========================================================================
   AGP Girls Registry dashboard — the registry spreadsheet's own summaries, live
   from the AGP beneficiary records:
   - KPI cards: registered, enrolled, dropouts, migrated, passed out, rates
   - charts: status by village, girls by class, enrolments by month, pass-outs by year
   - Centre Enrollment Status (as in the CENTRE_ENROLLMENT_STATUS sheet) + TOTAL
   - class × status matrix (CLASS_WISE_LIST) and the village-wise dropout follow-up
     list (VILLAGE_DROPOUT_LIST)
   Every number opens the list of girls behind it.
   ========================================================================== */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { db, useDb } from '@/store/db';
import { auth, useAuth } from '@/store/auth';
import { MONTHS, groupBy, num, pct, uniq } from '@/lib/util';
import { exportExcel, type ExportColumn } from '@/lib/export';
import { href } from '@/config/nav';
import { ChartCard } from '@/components/charts/ChartCard';
import { series } from '@/components/charts/chartSetup';
import { Drawer } from '@/components/ui/Modal';
import { openDialog } from '@/components/ui/dialogs';
import { Badge } from '@/components/ui/display';
import { ExportButton } from '@/components/ui/ExportButton';
import { Icon, type IconName } from '@/components/ui/Icon';
import type { Beneficiary } from '@/types/models';
import { GirlsTable } from './AgpDetails';
import { agpGirls, agpTargets } from './agpUtil';
import { Section } from './AgpUi';

/** Registry statuses, in display order, with their chart colour slot. */
const STATUSES: { id: string; slot: number }[] = [
  { id: 'Enrolled', slot: 3 }, { id: 'Re-enrolled', slot: 1 }, { id: 'Dropout', slot: 8 }, { id: 'Migrated', slot: 4 }, { id: 'Passed Out', slot: 7 },
];
const NO_CLASS = 'Not recorded';
const NO_VILLAGE = '';
const classOf = (b: Beneficiary) => b.grade || NO_CLASS;
const classOrder = (a: string, b: string) => (a === NO_CLASS ? 1 : b === NO_CLASS ? -1 : a.localeCompare(b, undefined, { numeric: true }));
const isEnrolled = (b: Beneficiary) => b.status === 'Enrolled' || b.status === 'Re-enrolled';

function openGirls(title: string, subtitle: string, girls: Beneficiary[]) {
  openDialog((close) => (
    <Drawer title={title} subtitle={`${subtitle} · ${girls.length} girl${girls.length === 1 ? '' : 's'}`} onClose={close} buttons={[{ label: 'Close', cls: 'btn-primary' }]}>
      <GirlsTable girls={girls} close={close} />
    </Drawer>
  ));
}

/** A count that opens the girls behind it. */
function N({ girls, title, sub, className = '' }: { girls: Beneficiary[]; title: string; sub: string; className?: string }) {
  if (!girls.length) return <span className={`zero ${className}`}>0</span>;
  return <button type="button" className={`agp-num ${className}`} onClick={(e) => { e.stopPropagation(); openGirls(title, sub, girls); }}>{num(girls.length)}</button>;
}

export function AgpRegistry() {
  useDb();
  useAuth();
  const [src, setSrc] = useState<'' | 'real' | 'sample'>('');
  const everyone = agpGirls();
  const all = everyone.filter((b) => (src === 'real' ? !b.sample : src === 'sample' ? !!b.sample : true));
  const centres = auth.scoped('schools').filter((s) => s.program === 'AGP');
  const [village, setVillage] = useState('');
  const [klass, setKlass] = useState('');
  const [status, setStatus] = useState('');
  const reset = () => { setVillage(''); setKlass(''); setStatus(''); setSrc(''); };

  const classes = uniq(all.map(classOf)).sort(classOrder);
  const villageName = (id: string) => (id ? db.locationName(id) : 'No centre');
  const byVillage = (b: Beneficiary) => !village || (village === 'none' ? !b.location : b.location === village);
  const byClass = (b: Beneficiary) => !klass || classOf(b) === klass;
  const byStatus = (b: Beneficiary) => !status || b.status === status;
  const girls = all.filter((b) => byVillage(b) && byClass(b) && byStatus(b));
  const scopeText = [...(src ? [src === 'real' ? 'Real records' : 'Sample records'] : []), village ? (village === 'none' ? 'No centre' : db.locationName(village)) : 'All villages', klass || 'all classes', status || 'all statuses'].join(' · ');

  /* ---- status tiles (status filter ignored so the split stays meaningful) ---- */
  const base = all.filter((b) => byVillage(b) && byClass(b));
  const ofStatus = (s: string) => base.filter((b) => b.status === s);
  const enrolledList = base.filter(isEnrolled);
  type Tile = { label: string; icon: IconName; girls: Beneficiary[]; note: string; color: string; share: number };
  const tiles: Tile[] = ([
    { label: 'Girls registered', icon: 'beneficiaries', girls: base, note: `${uniq(base.map((b) => b.location).filter(Boolean)).length} villages · ${uniq(base.map(classOf)).length} classes`, color: 'var(--ink-3)', share: 100 },
    { label: 'Currently enrolled', icon: 'checkCircle', girls: enrolledList, note: `${pct(enrolledList.length, base.length)} enrolment rate`, color: 'var(--series-3)', share: 0 },
    { label: 'Dropouts', icon: 'alert', girls: ofStatus('Dropout'), note: `${pct(ofStatus('Dropout').length, base.length)} dropout rate`, color: 'var(--series-8)', share: 0 },
    { label: 'Migrated', icon: 'pin', girls: ofStatus('Migrated'), note: `${pct(ofStatus('Migrated').length, base.length)} migration rate`, color: 'var(--series-4)', share: 0 },
    { label: 'Passed out', icon: 'schools', girls: ofStatus('Passed Out'), note: `${pct(ofStatus('Passed Out').length, base.length)} · 8th / 10th / other`, color: 'var(--series-7)', share: 0 },
  ] as Tile[]).map((t) => ({ ...t, share: t.share || (base.length ? (100 * t.girls.length) / base.length : 0) }));

  const [min, max] = agpTargets().studentsPerCentre;

  /* ---- centre enrolment status (follows class filter; one row per village) ---- */
  const forCentres = all.filter(byClass);
  const villageIds = [...centres.map((c) => c.id), ...(forCentres.some((b) => !b.location) ? [NO_VILLAGE] : [])];
  const centreRows = villageIds
    .map((id) => {
      const list = forCentres.filter((b) => (b.location || NO_VILLAGE) === id);
      return { id, name: villageName(id), list, by: (s: string) => list.filter((b) => b.status === s), enrolled: list.filter(isEnrolled) };
    })
    .filter((r) => r.list.length);
  const centreTotal = { list: forCentres, by: (s: string) => forCentres.filter((b) => b.status === s), enrolled: forCentres.filter(isEnrolled) };

  /* ---- class × status (follows village filter) ---- */
  const forClasses = all.filter(byVillage);
  const classRows = uniq(forClasses.map(classOf)).sort(classOrder).map((c) => ({ c, list: forClasses.filter((b) => classOf(b) === c) }));

  /* ---- dropout follow-up list (follows village + class) ---- */
  const dropouts = all.filter((b) => b.status === 'Dropout' && byVillage(b) && byClass(b));
  const dropByVillage = groupBy(dropouts, (b) => b.location || NO_VILLAGE);

  /* ---- charts ---- */
  const chartVillages = centreRows.map((r) => r.id);
  const statusByVillage = () => ({
    type: 'bar' as const, stacked: true, horizontal: true,
    data: {
      labels: chartVillages.map(villageName),
      datasets: STATUSES.filter((s) => girls.some((b) => b.status === s.id)).map((s) => ({
        label: s.id, backgroundColor: series(s.slot),
        data: chartVillages.map((id) => girls.filter((b) => (b.location || NO_VILLAGE) === id && b.status === s.id).length),
      })),
    },
  });
  const byClassChart = () => {
    const cls = uniq(girls.map(classOf)).sort(classOrder);
    return {
      type: 'bar' as const, stacked: true,
      options: { scales: { x: { ticks: { autoSkip: false } } } },
      data: {
        labels: cls,
        datasets: STATUSES.filter((s) => girls.some((b) => b.status === s.id)).map((s) => ({
          label: s.id, backgroundColor: series(s.slot), data: cls.map((c) => girls.filter((b) => classOf(b) === c && b.status === s.id).length),
        })),
      },
    };
  };
  const enrolMonths = uniq(girls.filter((b) => b.enrolledOn).map((b) => b.enrolledOn.slice(0, 7))).sort();
  const monthLabel = (k: string) => `${MONTHS[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`;
  const enrolChart = () => ({
    type: 'bar' as const,
    data: { labels: enrolMonths.map(monthLabel), datasets: [{ label: 'Girls enrolled', backgroundColor: series(3), data: enrolMonths.map((k) => girls.filter((b) => b.enrolledOn?.startsWith(k)).length) }] },
  });
  const passed = girls.map((b) => ({ b, m: String(b.remarks || '').match(/Passed (Class \d+|Graduate) \((\d{4})\)/) })).filter((x) => x.m);
  const passYears = uniq(passed.map((x) => x.m![2])).sort();
  const passClasses = uniq(passed.map((x) => x.m![1])).sort(classOrder);
  const passChart = () => ({
    type: 'bar' as const,
    data: {
      labels: passYears,
      datasets: passClasses.map((c, i) => ({ label: `${c} pass-out`, backgroundColor: series([2, 7, 5, 6][i % 4]), data: passYears.map((y) => passed.filter((x) => x.m![1] === c && x.m![2] === y).length) })),
    },
  });

  /* ---- export ---- */
  type CRow = typeof centreRows[number];
  const onExcel = () => {
    const centreCols: ExportColumn<CRow>[] = [
      { label: 'Centre / Village', value: (r) => r.name },
      { label: 'Enrolled', value: (r) => r.enrolled.length },
      { label: 'Dropouts', value: (r) => r.by('Dropout').length },
      { label: 'Migrated', value: (r) => r.by('Migrated').length },
      { label: 'Passed out', value: (r) => r.by('Passed Out').length },
      { label: 'Total registered', value: (r) => r.list.length },
      { label: 'Dropout rate (%)', value: (r) => +(100 * r.by('Dropout').length / r.list.length).toFixed(1) },
      { label: 'Migration rate (%)', value: (r) => +(100 * r.by('Migrated').length / r.list.length).toFixed(1) },
      { label: 'Enrolment rate (%)', value: (r) => +(100 * r.enrolled.length / r.list.length).toFixed(1) },
    ];
    const girlCols: ExportColumn<Beneficiary>[] = [
      { label: 'Roll code', value: (b) => b.rollCode }, { label: 'Name', value: (b) => b.name }, { label: 'Village', value: (b) => villageName(b.location) }, { label: 'Status', value: (b) => b.status },
      { label: 'Class', value: (b) => b.grade }, { label: 'Age', value: (b) => b.age }, { label: "Father's name", value: (b) => b.father },
      { label: 'Mobile', value: (b) => b.mobile }, { label: 'Enrolled on', value: (b) => b.enrolledOn }, { label: 'Remarks', value: (b) => b.remarks },
    ];
    exportExcel('AGP Girls Registry', [
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      { name: 'Centre enrolment status', title: `Centre enrolment status — ${klass || 'all classes'}`, columns: centreCols as any, rows: [...centreRows, { ...centreTotal, id: 'total', name: 'TOTAL (all centres)' }] as any },
      { name: 'Dropout list', title: `Village-wise dropout list — ${scopeText}`, columns: girlCols, rows: [...dropouts].sort((a, b) => villageName(a.location).localeCompare(villageName(b.location))) },
      { name: 'Girls', title: `AGP girls — ${scopeText}`, columns: girlCols, rows: girls },
    ]);
    db.log('Exported', 'dashboard', '—', `AGP girls registry (Excel) — ${scopeText}`);
  };

  const rate = (n: number, d: number, warn = 30) => <span className={`rate ${d && (100 * n) / d >= warn ? 'high' : ''}`}>{pct(n, d)}</span>;
  const dirty = !!(village || klass || status || src);
  const visibleStatuses = STATUSES.filter((s) => forClasses.some((b) => b.status === s.id));
  const placeText = village ? villageName(village === 'none' ? '' : village) : 'All villages';

  return (
    <>
      <div className="card filters-bar agp-filters no-print">
        <span className="agp-filters-title"><Icon name="filter" />Filters</span>
        <label className="agp-field"><span>Village</span>
          <select className="select" value={village} onChange={(e) => setVillage(e.target.value)}>
            <option value="">All villages</option>
            {centres.map((c) => <option key={c.id} value={c.id}>{c.code ? `${c.name} (${c.code})` : c.name}</option>)}
            {all.some((b) => !b.location) && <option value="none">No centre recorded</option>}
          </select>
        </label>
        <label className="agp-field"><span>Class</span>
          <select className="select" value={klass} onChange={(e) => setKlass(e.target.value)}>
            <option value="">All classes</option>
            {classes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="agp-field"><span>Status</span>
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.filter((s) => all.some((b) => b.status === s.id)).map((s) => <option key={s.id} value={s.id}>{s.id}</option>)}
          </select>
        </label>
        <label className="agp-field"><span>Records</span>
          <select className="select" value={src} onChange={(e) => setSrc(e.target.value as '' | 'real' | 'sample')}>
            <option value="">Real + sample</option>
            <option value="real">Real records only</option>
            <option value="sample">Sample records only</option>
          </select>
        </label>
        <span className="grow" />
        {dirty && <button className="btn btn-ghost btn-sm" onClick={reset}><Icon name="refresh" />Reset</button>}
        {auth.can('dashboard', 'export') && <ExportButton onExcel={onExcel} />}
      </div>

      <Section n={1} title="Registry overview" sub={<>{scopeText.replace(/ · all statuses$/, '')} · share of girls registered · click a number for the list</>}>
        <div className="agp-tiles">
          {tiles.map((t) => (
            <button key={t.label} type="button" className="agp-tile" onClick={() => openGirls(t.label, scopeText, t.girls)} disabled={!t.girls.length} title={`${t.label} — click for the girls`}>
              <span className="agp-tile-head"><span className="kpi-icon"><Icon name={t.icon} /></span>{t.label}</span>
              <b>{num(t.girls.length)}</b>
              <span className="agp-tile-bar" aria-hidden="true"><i style={{ width: `${t.share}%`, background: t.color }} /></span>
              <small>{t.note}</small>
            </button>
          ))}
        </div>
      </Section>

      <Section n={2} title="Where the girls are" sub={`${scopeText} · by village and by class, split by status`}>
        <div className="grid grid-12 dash-row">
          <div className="span-7">
            <ChartCard title="Girls by village and status" sub="Stacked by status" height="tall" module="dashboard" build={statusByVillage}
              table={() => ({ columns: [{ key: 'v', label: 'Village' }, ...STATUSES.map((s) => ({ key: s.id, label: s.id, num: true })), { key: 't', label: 'Total', num: true }],
                rows: chartVillages.map((id) => ({ v: villageName(id), t: girls.filter((b) => (b.location || NO_VILLAGE) === id).length, ...Object.fromEntries(STATUSES.map((s) => [s.id, girls.filter((b) => (b.location || NO_VILLAGE) === id && b.status === s.id).length])) })) })} />
          </div>
          <div className="span-5">
            <ChartCard title="Girls by class" sub="Stacked by status" height="tall" module="dashboard" build={byClassChart}
              table={() => ({ columns: [{ key: 'c', label: 'Class' }, { key: 'n', label: 'Girls', num: true }], rows: uniq(girls.map(classOf)).sort(classOrder).map((c) => ({ c, n: girls.filter((b) => classOf(b) === c).length })) })} />
          </div>
        </div>
      </Section>

      <Section n={3} title="Enrolment and outcomes over time" sub="Girls with a recorded enrolment date, and the pass-out lists">
        <div className="grid grid-12 dash-row">
          <div className="span-7">
            <ChartCard title="Enrolments by month" sub={`${num(girls.filter((b) => b.enrolledOn).length)} girls with an enrolment date`} module="dashboard" build={enrolChart}
              table={() => ({ columns: [{ key: 'm', label: 'Month' }, { key: 'n', label: 'Girls enrolled', num: true }], rows: enrolMonths.map((k) => ({ m: monthLabel(k), n: girls.filter((b) => b.enrolledOn?.startsWith(k)).length })) })} />
          </div>
          <div className="span-5">
            <ChartCard title="Pass-outs by year" sub="By class passed" module="dashboard" build={passChart}
              table={() => ({ columns: [{ key: 'y', label: 'Year' }, ...passClasses.map((c) => ({ key: c, label: c, num: true }))], rows: passYears.map((y) => ({ y, ...Object.fromEntries(passClasses.map((c) => [c, passed.filter((x) => x.m![1] === c && x.m![2] === y).length])) })) })} />
          </div>
        </div>
      </Section>

      <Section n={4} title="Status by centre and class" sub="Rates are shares of all girls registered · click a number for the girls">
        <div className="card agp-table">
          <div className="card-head"><div><h2>Centre enrolment status</h2><div className="sub">{klass || 'All classes'} · target {min}–{max} enrolled per centre · click a row to filter by village</div></div></div>
          <div className="table-wrap">
            <table className="table compact">
              <thead>
                <tr>
                  <th className="agp-first">Centre / Village</th>
                  <th className="num">Enrolled</th><th>vs target</th><th className="num">Dropouts</th><th className="num">Migrated</th><th className="num">Passed out</th>
                  <th className="num">Registered</th><th className="num">Dropout rate</th><th className="num">Migration rate</th><th>Enrolment rate</th>
                </tr>
              </thead>
              <tbody>
                {centreRows.map((r) => {
                  const c = db.location(r.id);
                  const n = r.enrolled.length;
                  return (
                    <tr key={r.id || 'none'} className={`clickable ${village === (r.id || 'none') ? 'selected' : ''}`} onClick={() => setVillage(village === (r.id || 'none') ? '' : r.id || 'none')} title="Click to filter by this village">
                      <td className="agp-first agp-centre">
                        {c?.code && <span className="agp-roll agp-code">{c.code}</span>}{r.name}
                        {c?.facilitator ? <span className="cell-sub">CF {c.facilitator} · PL {c.peerLeaders?.join(', ')}</span> : null}
                      </td>
                      <td className="num"><N girls={r.enrolled} title={`${r.name} — enrolled`} sub={klass || 'All classes'} /></td>
                      <td>{r.id ? (n < min ? <Badge tone="warn">{min - n} below</Badge> : n > max ? <Badge tone="info">{n - max} above</Badge> : <Badge tone="good">on target</Badge>) : '—'}</td>
                      <td className="num"><N girls={r.by('Dropout')} title={`${r.name} — dropouts`} sub={klass || 'All classes'} /></td>
                      <td className="num"><N girls={r.by('Migrated')} title={`${r.name} — migrated`} sub={klass || 'All classes'} /></td>
                      <td className="num"><N girls={r.by('Passed Out')} title={`${r.name} — passed out`} sub={klass || 'All classes'} /></td>
                      <td className="num"><N girls={r.list} title={`${r.name} — all girls`} sub={klass || 'All classes'} /></td>
                      <td className="num">{rate(r.by('Dropout').length, r.list.length)}</td>
                      <td className="num">{rate(r.by('Migrated').length, r.list.length, 10)}</td>
                      <td><Meter value={r.list.length ? (100 * n) / r.list.length : 0} /></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td className="agp-first">TOTAL (all centres)</td>
                  <td className="num">{num(centreTotal.enrolled.length)}</td><td />
                  <td className="num">{num(centreTotal.by('Dropout').length)}</td>
                  <td className="num">{num(centreTotal.by('Migrated').length)}</td><td className="num">{num(centreTotal.by('Passed Out').length)}</td>
                  <td className="num">{num(centreTotal.list.length)}</td>
                  <td className="num">{pct(centreTotal.by('Dropout').length, centreTotal.list.length)}</td>
                  <td className="num">{pct(centreTotal.by('Migrated').length, centreTotal.list.length)}</td>
                  <td><Meter value={centreTotal.list.length ? (100 * centreTotal.enrolled.length) / centreTotal.list.length : 0} /></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
        <div className="agp-sec-gap" />
            <div className="card agp-table">
              <div className="card-head"><div><h2>Class-wise girls</h2><div className="sub">{placeText} · click a number for the girls</div></div></div>
              <div className="table-wrap">
                <table className="table compact">
                  <thead><tr><th className="agp-first">Class</th>{visibleStatuses.map((s) => <th key={s.id} className="num">{s.id}</th>)}<th className="num">Total</th></tr></thead>
                  <tbody>
                    {classRows.map(({ c, list }) => (
                      <tr key={c}>
                        <td className="agp-first">{c}</td>
                        {visibleStatuses.map((s) => (
                          <td key={s.id} className="num"><N girls={list.filter((b) => b.status === s.id)} title={`${c} — ${s.id}`} sub={placeText} /></td>
                        ))}
                        <td className="num"><N girls={list} title={c} sub={placeText} /></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr><td className="agp-first">TOTAL</td>{visibleStatuses.map((s) => <td key={s.id} className="num">{num(forClasses.filter((b) => b.status === s.id).length)}</td>)}<td className="num">{num(forClasses.length)}</td></tr></tfoot>
                </table>
              </div>
            </div>
      </Section>

      <Section n={5} title="Dropout follow-up" sub={`${placeText} · girls to call or visit for re-enrolment, grouped by village`}>
            <div className="card agp-table">
              <div className="card-head"><div><h2>Dropout follow-up list <span className="agp-count">{dropouts.length}</span></h2><div className="sub">{scopeText.split(' · ').slice(0, 2).join(' · ')} · open a name to update her status after a visit</div></div></div>
              <div className="table-wrap agp-droplist">
                <table className="table compact">
                  <thead><tr><th>Roll code</th><th>Name</th><th>Class</th><th className="num">Age</th><th>Father</th><th>Mobile</th></tr></thead>
                  {Object.keys(dropByVillage).sort((a, b) => villageName(a).localeCompare(villageName(b))).map((v) => (
                    <tbody key={v || 'none'}>
                      <tr className="agp-group"><td colSpan={6}><Icon name="pin" />{villageName(v)} <Badge status="Dropout">{dropByVillage[v].length}</Badge></td></tr>
                      {[...dropByVillage[v]].sort((a, b) => (a.rollCode || '~').localeCompare(b.rollCode || '~')).map((b) => (
                        <tr key={b.id}>
                          <td className="agp-roll">{b.rollCode || '—'}</td>
                          <td>{auth.can('beneficiaries') ? <Link to={href('beneficiaries', { id: b.id })}>{b.name}</Link> : b.name}{b.sample && <span className="agp-sample">sample</span>}{b.remarks && !b.sample && <span className="cell-sub">{b.remarks}</span>}</td>
                          <td>{b.grade || '—'}</td>
                          <td className="num">{b.age || '—'}</td>
                          <td>{b.father || '—'}</td>
                          <td>{b.mobile ? <a href={`tel:${b.mobile}`}>{b.mobile}</a> : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  ))}
                  {!dropouts.length && <tbody><tr><td colSpan={6}><div className="empty"><Icon name="checkCircle" /><strong>No dropouts for these filters</strong></div></td></tr></tbody>}
                </table>
              </div>
            </div>
      </Section>
    </>
  );
}

/** Percentage with a thin bar — used for enrolment rate. */
function Meter({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <span className="agp-meter" title={`${v.toFixed(1)}%`}>
      <span className="agp-meter-track"><i style={{ width: `${v}%` }} /></span>
      <span className="agp-meter-val">{`${Math.round(v * 10) / 10}%`}</span>
    </span>
  );
}
