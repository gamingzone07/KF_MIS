/* AGP dashboard drill-downs — side panels opened from a KPI card, a month, a village or a facilitator.
   Each shows the numbers and records behind the dashboard figure for the current filters. */
import { Link } from 'react-router-dom';
import { db, useDb } from '@/store/db';
import { auth } from '@/store/auth';
import { fmtDate, groupBy, num, uniq } from '@/lib/util';
import { fyLabel } from '@/lib/dateRange';
import { href } from '@/config/nav';
import { Drawer, type ModalButton } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/display';
import { Icon } from '@/components/ui/Icon';
import { openDialog } from '@/components/ui/dialogs';
import type { Activity, Beneficiary, Indicator } from '@/types/models';
import {
  FY_MONTHS, KPI_META, REAL_KPIS, agpEntries, agpGirls, filterEntries, filterText, fyOf, girlsForKpi, monthName, monthOf, totalsOf,
  type AgpFilters, type Totals,
} from './agpUtil';

/** Callbacks into the dashboard's filter state. */
export interface FilterActions {
  setMonth: (m: number) => void;
  setVillage: (id: string) => void;
  setFacilitator: (name: string) => void;
}

const inds = () => db.program('AGP')?.indicators ?? [];
const sumKey = (list: Activity[], key: string) => list.reduce((s, a) => s + (Number(a.values[key]) || 0), 0);

/* ---------------- openers ---------------- */
export const openKpiDetail = (ind: Indicator, f: AgpFilters, act: FilterActions) =>
  openDialog((close) => <KpiDetail ind={ind} f={f} act={act} close={close} />);
export const openVillageDetail = (id: string, f: AgpFilters, act: FilterActions) =>
  openDialog((close) => <VillageDetail id={id} f={f} act={act} close={close} />);
export const openFacilitatorDetail = (name: string, f: AgpFilters, act: FilterActions) =>
  openDialog((close) => <FacilitatorDetail name={name} f={f} act={act} close={close} />);
export const openMonthDetail = (m: number, f: AgpFilters, act: FilterActions) =>
  openDialog((close) => <MonthDetail m={m} f={f} act={act} close={close} />);

/* ---------------- KPI card ---------------- */
function KpiDetail({ ind, f, act, close }: { ind: Indicator; f: AgpFilters; act: FilterActions; close: () => void }) {
  useDb();
  const all = agpEntries();
  const set = filterEntries(all, f);
  const total = sumKey(set, ind.key);
  const byMonth = FY_MONTHS.map((m) => ({ m, n: sumKey(filterEntries(all, { ...f, month: m }), ind.key) }));
  const byVillage = Object.entries(groupBy(set, (a) => a.location)).map(([id, l]) => ({ id, n: sumKey(l, ind.key) })).sort((a, b) => b.n - a.n);
  const byFac = Object.entries(groupBy(set, (a) => a.facilitator)).map(([name, l]) => ({ name, n: sumKey(l, ind.key) })).sort((a, b) => b.n - a.n);
  const girls = girlsForKpi(ind.key, f);
  const contributing = set.filter((a) => Number(a.values[ind.key])).sort((a, b) => b.date.localeCompare(a.date));
  const real = REAL_KPIS.has(ind.key);

  return (
    <Drawer title={ind.label} subtitle={filterText(f)} onClose={close} buttons={[{ label: 'Close', cls: 'btn-primary' }]}>
      <div className="agp-detail-hero">
        <b>{num(total)}</b>
        <span>{real ? 'From the AGP registry (real data)' : 'From monthly village entries — currently sample numbers'}</span>
      </div>

      <Section title={`By month — ${fyLabel(f.fy)}`} hint="Village and facilitator filters apply. Click a month to filter the dashboard.">
        <SimpleTable head={['Month', ind.label]} rows={byMonth.map((r) => ({
          key: String(r.m), cells: [monthName(f.fy, r.m), num(r.n)], on: r.m === f.month, zero: !r.n,
          onClick: () => { act.setMonth(f.month === r.m ? 0 : r.m); close(); },
        }))} total={num(byMonth.reduce((s, r) => s + r.n, 0))} />
      </Section>

      <div className="agp-detail-cols">
        <Section title="By village">
          <SimpleTable head={['Village', 'Total']} rows={byVillage.map((r) => ({
            key: r.id, cells: [db.locationName(r.id), num(r.n)], zero: !r.n, onClick: () => { close(); openVillageDetail(r.id, f, act); },
          }))} total={num(total)} />
        </Section>
        <Section title="By facilitator">
          <SimpleTable head={['Facilitator', 'Total']} rows={byFac.map((r) => ({
            key: r.name, cells: [r.name, num(r.n)], zero: !r.n, onClick: () => { close(); openFacilitatorDetail(r.name, f, act); },
          }))} total={num(total)} />
        </Section>
      </div>

      {girls && (
        <Section title={`Girls counted (${girls.length})`} hint={ind.key === 'enrollment' ? 'Girls with an enrolment date in this period.' : 'Pass-outs are counted in April of the pass-out year.'}>
          <GirlsTable girls={girls} close={close} />
        </Section>
      )}

      <Section title={`Monthly entries with a value (${contributing.length})`}>
        <EntriesTable entries={contributing} valueKey={ind.key} close={close} />
      </Section>
    </Drawer>
  );
}

/* ---------------- village ---------------- */
function VillageDetail({ id, f, act, close }: { id: string; f: AgpFilters; act: FilterActions; close: () => void }) {
  useDb();
  const centre = db.location(id);
  const girls = agpGirls().filter((b) => b.location === id);
  const vf: AgpFilters = { ...f, village: id };
  const set = filterEntries(agpEntries(), vf, ['facilitator']);
  const fyEntries = filterEntries(agpEntries(), vf, ['month', 'facilitator']).sort((a, b) => a.date.localeCompare(b.date));
  const byStatus = groupBy(girls, (b) => b.status);
  const byClass = groupBy(girls, (b) => b.grade || 'Not recorded');
  const buttons: ModalButton[] = [
    { label: f.village === id ? 'Clear village filter' : 'Filter dashboard by this village', cls: 'btn-ghost', left: true, icon: 'filter', onClick: () => { act.setVillage(f.village === id ? '' : id); close(); } },
    { label: 'Close', cls: 'btn-primary' },
  ];
  if (!centre) return <Drawer title="Village not found" onClose={close} buttons={[{ label: 'Close' }]} />;
  return (
    <Drawer title={centre.name} subtitle={`Community centre · ${fyLabel(f.fy)} · ${f.month ? monthName(f.fy, f.month) : 'all months'}`} onClose={close} buttons={buttons}>
      <div style={{ marginBottom: 14 }}><Badge status={centre.status} /> <span className="chip">{centre.block} block</span> <span className="chip">{centre.district}</span></div>
      <dl className="dl">
        <dt>Village</dt><dd>{centre.village}</dd>
        <dt>Facilitators ({fyLabel(f.fy)})</dt><dd>{uniq(fyEntries.map((a) => a.facilitator)).join(', ') || '—'}</dd>
        <dt>Community facilitator</dt><dd>{centre.facilitator || centre.head || <span className="muted">Not recorded</span>}{centre.sampleFields?.includes('facilitator') && <span className="agp-sample">sample</span>}</dd>
        <dt>Peer leaders</dt><dd>{centre.peerLeaders?.join(', ') || <span className="muted">Not recorded</span>}{centre.sampleFields?.includes('peerLeaders') && <span className="agp-sample">sample</span>}</dd>
        <dt>Contact</dt><dd>{centre.contact || <span className="muted">Not recorded</span>}{centre.sampleFields?.includes('contact') && <span className="agp-sample">sample</span>}</dd>
      </dl>

      <Section title={`Girls (${girls.length})`}>
        <div className="chips" style={{ marginBottom: 8 }}>
          {Object.entries(byStatus).map(([s, l]) => <span key={s} className="chip"><Badge status={s} /> {l.length}</span>)}
        </div>
        <div className="chips">
          {Object.entries(byClass).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).map(([c, l]) => <span key={c} className="chip">{c}: {l.length}</span>)}
        </div>
      </Section>

      <Section title="KPI totals" hint={`${fyLabel(f.fy)} · ${f.month ? monthName(f.fy, f.month) : 'all months'}`}>
        <KpiValueTable totals={totalsOf(inds(), set)} />
      </Section>

      <Section title={`Monthly entries — ${fyLabel(f.fy)} (${fyEntries.length})`}>
        <EntriesTable entries={fyEntries} close={close} showVillage={false} />
      </Section>

      <Section title="Girls' list">
        <GirlsTable girls={girls} close={close} />
        {auth.can('beneficiaries') && (
          <Link className="btn btn-sm" style={{ marginTop: 10 }} to={href('beneficiaries', { location: id })} onClick={close}><Icon name="beneficiaries" />Open in Beneficiaries</Link>
        )}
      </Section>
    </Drawer>
  );
}

/* ---------------- facilitator ---------------- */
function FacilitatorDetail({ name, f, act, close }: { name: string; f: AgpFilters; act: FilterActions; close: () => void }) {
  useDb();
  const ff: AgpFilters = { ...f, facilitator: name };
  const set = filterEntries(agpEntries(), ff, ['village']);
  const villages = uniq(set.map((a) => a.location));
  return (
    <Drawer title={name} subtitle={`Facilitator · ${fyLabel(f.fy)} · ${f.month ? monthName(f.fy, f.month) : 'all months'}`} onClose={close} buttons={[
      { label: f.facilitator === name ? 'Clear facilitator filter' : 'Filter dashboard by this facilitator', cls: 'btn-ghost', left: true, icon: 'filter', onClick: () => { act.setFacilitator(f.facilitator === name ? '' : name); close(); } },
      { label: 'Close', cls: 'btn-primary' },
    ]}>
      <Section title={`Villages (${villages.length})`}>
        <div className="chips">
          {villages.map((v) => <button key={v} className="chip agp-chip-btn" onClick={() => { close(); openVillageDetail(v, f, act); }}>{db.locationName(v)}</button>)}
        </div>
      </Section>
      <Section title="KPI totals"><KpiValueTable totals={totalsOf(inds(), set)} /></Section>
      <Section title={`Monthly entries (${set.length})`}>
        <EntriesTable entries={[...set].sort((a, b) => b.date.localeCompare(a.date))} close={close} />
      </Section>
    </Drawer>
  );
}

/* ---------------- month ---------------- */
function MonthDetail({ m, f, act, close }: { m: number; f: AgpFilters; act: FilterActions; close: () => void }) {
  useDb();
  const mf: AgpFilters = { ...f, month: m };
  const set = filterEntries(agpEntries(), mf);
  return (
    <Drawer title={monthName(f.fy, m)} subtitle={filterText(mf)} onClose={close} buttons={[
      { label: f.month === m ? 'Clear month filter' : 'Filter dashboard by this month', cls: 'btn-ghost', left: true, icon: 'filter', onClick: () => { act.setMonth(f.month === m ? 0 : m); close(); } },
      { label: 'Close', cls: 'btn-primary' },
    ]}>
      <Section title="KPI totals"><KpiValueTable totals={totalsOf(inds(), set)} /></Section>
      <Section title={`Village entries (${set.length})`} hint="Click a row to open the entry in Field Activities.">
        <EntriesTable entries={[...set].sort((a, b) => db.locationName(a.location).localeCompare(db.locationName(b.location)))} close={close} />
      </Section>
      {!set.length && <p className="muted">No monthly entries for {monthName(f.fy, m)} yet.</p>}
    </Drawer>
  );
}

/* ---------------- building blocks ---------------- */
function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="detail-section">
      <h3>{title}</h3>
      {hint && <p className="muted agp-hint">{hint}</p>}
      {children}
    </div>
  );
}

interface SimpleRow { key: string; cells: React.ReactNode[]; on?: boolean; zero?: boolean; onClick?: () => void }
function SimpleTable({ head, rows, total }: { head: string[]; rows: SimpleRow[]; total?: string }) {
  if (!rows.length) return <p className="muted">No data for these filters.</p>;
  return (
    <div className="table-wrap">
      <table className="table compact agp-mini">
        <thead><tr>{head.map((h, i) => <th key={h} className={i ? 'num' : ''}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={`${r.on ? 'selected' : ''} ${r.onClick ? 'clickable' : ''}`} onClick={r.onClick}>
              {r.cells.map((c, i) => <td key={i} className={i ? `num ${r.zero ? 'zero' : ''}` : ''}>{c}</td>)}
            </tr>
          ))}
        </tbody>
        {total !== undefined && <tfoot><tr><td>Total</td>{head.slice(1).map((h) => <td key={h} className="num">{total}</td>)}</tr></tfoot>}
      </table>
    </div>
  );
}

function KpiValueTable({ totals }: { totals: Totals }) {
  return (
    <SimpleTable head={['KPI', 'Total']} rows={inds().map((i) => ({
      key: i.key, zero: !totals[i.key],
      cells: [<>{i.label}{REAL_KPIS.has(i.key) && <span className="agp-real" title="From the AGP registry">real</span>}</>, num(totals[i.key])],
    }))} />
  );
}

function EntriesTable({ entries, valueKey, close, showVillage = true }: { entries: Activity[]; valueKey?: string; close: () => void; showVillage?: boolean }) {
  if (!entries.length) return <p className="muted">No monthly entries.</p>;
  const canOpen = auth.can('activities');
  return (
    <div className="table-wrap">
      <table className="table compact agp-mini">
        <thead>
          <tr>
            <th>Month</th>{showVillage && <th>Village</th>}<th>Facilitator</th><th>Status</th>
            <th className="num">{valueKey ? KPI_META[valueKey]?.short ?? 'Value' : 'All KPIs'}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((a) => (
            <tr key={a.id}>
              <td>{canOpen ? <Link to={href('activities', { id: a.id })} onClick={close}>{monthName(fyOf(a.date), monthOf(a.date))}</Link> : fmtDate(a.date)}</td>
              {showVillage && <td>{db.locationName(a.location)}</td>}
              <td>{a.facilitator}</td>
              <td><Badge status={a.status} /></td>
              <td className="num">{num(valueKey ? a.values[valueKey] : Object.values(a.values).reduce((s, v) => s + (Number(v) || 0), 0))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function GirlsTable({ girls, close }: { girls: Beneficiary[]; close: () => void }) {
  if (!girls.length) return <p className="muted">No girls for these filters.</p>;
  const canOpen = auth.can('beneficiaries');
  return (
    <div className="table-wrap agp-girls">
      <table className="table compact agp-mini">
        <thead><tr><th>Roll code</th><th>Name</th><th>Village</th><th>Class</th><th>Status</th><th className="num">Age</th><th>Mobile</th></tr></thead>
        <tbody>
          {[...girls].sort((a, b) => (a.rollCode || "~").localeCompare(b.rollCode || "~") || a.name.localeCompare(b.name)).map((b) => (
            <tr key={b.id}>
              <td className="agp-roll">{b.rollCode || "—"}</td>
              <td>{canOpen ? <Link to={href('beneficiaries', { id: b.id })} onClick={close}>{b.name}</Link> : b.name}{b.sample && <span className="agp-sample">sample</span>}{b.father && <span className="cell-sub">D/o {b.father}</span>}</td>
              <td>{db.locationName(b.location)}</td>
              <td>{b.grade || '—'}</td>
              <td><Badge status={b.status} /></td>
              <td className="num">{b.age || '—'}</td>
              <td>{b.mobile || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
