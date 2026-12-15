/* Donors & Grants module — funders, sanctioned grants, receipts, utilisation and reporting deadlines. */
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { db } from '@/store/db';
import { auth } from '@/store/auth';
import { MONTHS, fmtDate, money, moneyShort, pct, sum, today, uniq } from '@/lib/util';
import { useCrud, CrudActions, CrudTable } from '@/components/crud/useCrud';
import { Badge, KpiTiles, PageHead, ProgramChip, Progress, Who } from '@/components/ui/display';
import { ChartCard } from '@/components/charts/ChartCard';
import { series } from '@/components/charts/chartSetup';
import type { Column } from '@/components/ui/DataTable';
import type { FieldDef, FormValues } from '@/components/ui/Form';
import type { ExportColumn } from '@/lib/export';
import type { Donor, Grant } from '@/types/models';
import './donors.css';

const DONOR_STATUS = ['Active', 'Prospect', 'Lapsed'];
const GRANT_STATUS = ['Proposal', 'Active', 'Closed'];
const FREQ = ['Monthly', 'Quarterly', 'Half-yearly', 'Annual'];

const donorTypes = () => db.data.masters.donorTypes;
const donorName = (id: string) => db.get('donors', id)?.name || '—';
const grantsOf = (id: string) => auth.scoped('grants').filter((g) => g.donor === id);
const lifetime = (id: string) => sum(grantsOf(id).filter((g) => g.status !== 'Proposal'), (g) => g.amount);
const programOptions = () => auth.programs().map((p) => ({ value: p.id, label: p.name }));
const donorOptions = () => db.all('donors').map((d) => ({ value: d.id, label: d.name }));

/* ---------------- Donors ---------------- */
const donorColumns: Column<Donor>[] = [
  { key: 'name', label: 'Donor', render: (r) => <Who name={r.name} sub={`${r.id} · ${r.city || ''}`} /> },
  { key: 'type', label: 'Type', render: (r) => <span className="chip">{r.type}</span> },
  { key: 'contact', label: 'Contact person', render: (r) => <>{r.contact}<span className="cell-sub">{r.email}</span></> },
  { key: 'grants', label: 'Grants', align: 'num', value: (r) => grantsOf(r.id).length },
  { key: 'lifetime', label: 'Lifetime giving', align: 'num', value: (r) => lifetime(r.id), render: (r) => <span className="money">{money(lifetime(r.id))}</span> },
  { key: 'since', label: 'Since', render: (r) => fmtDate(r.since) },
  { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
];

const donorExport: ExportColumn<Donor>[] = [
  { label: 'ID', value: (r) => r.id }, { label: 'Donor', value: (r) => r.name }, { label: 'Type', value: (r) => r.type }, { label: 'Contact Person', value: (r) => r.contact },
  { label: 'Email', value: (r) => r.email }, { label: 'Phone', value: (r) => r.phone }, { label: 'City', value: (r) => r.city }, { label: 'Since', value: (r) => r.since },
  { label: 'Grants', value: (r) => grantsOf(r.id).length }, { label: 'Lifetime Giving (INR)', value: (r) => lifetime(r.id) }, { label: 'Status', value: (r) => r.status }, { label: 'Notes', value: (r) => r.notes },
];

const donorFields = (): FieldDef[] => [
  { type: 'section', label: 'Organisation' },
  { key: 'name', label: 'Donor / organisation name', required: true, span: 2 },
  { key: 'type', label: 'Donor type', type: 'select', options: donorTypes(), required: true },
  { key: 'status', label: 'Relationship status', type: 'select', options: DONOR_STATUS, required: true },
  { key: 'city', label: 'City' },
  { key: 'since', label: 'Donor since', type: 'date' },
  { type: 'section', label: 'Primary contact' },
  { key: 'contact', label: 'Contact person', required: true },
  { key: 'phone', label: 'Phone', type: 'tel', pattern: '^[0-9+\\- ]{8,15}$', patternMsg: 'Enter a valid phone number.' },
  { key: 'email', label: 'Email', type: 'email', required: true, span: 2 },
  { key: 'notes', label: 'Notes', type: 'textarea', span: 2 },
];

function DonorDetail({ r }: { r: Donor }) {
  const gs = grantsOf(r.id);
  return (
    <>
      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}><Badge status={r.status} /><span className="chip">{r.type}</span></div>
      <dl className="dl">
        <dt>Contact</dt><dd>{r.contact}</dd>
        <dt>Email</dt><dd><a href={`mailto:${r.email}`}>{r.email}</a></dd>
        <dt>Phone</dt><dd>{r.phone || '—'}</dd>
        <dt>City</dt><dd>{r.city || '—'}</dd>
        <dt>Donor since</dt><dd>{fmtDate(r.since)}</dd>
        <dt>Lifetime giving</dt><dd>{money(lifetime(r.id))}</dd>
      </dl>
      {r.notes && <div className="detail-section"><h3>Notes</h3><p className="secondary">{r.notes}</p></div>}
      <div className="detail-section">
        <h3>Grants ({gs.length})</h3>
        {gs.length ? (
          <table className="table compact">
            <thead><tr><th>Grant</th><th>Status</th><th className="num">Sanctioned</th><th>Utilised</th></tr></thead>
            <tbody>
              {gs.map((g) => (
                <tr key={g.id}>
                  <td>{g.title}<span className="cell-sub">{fmtDate(g.start)} – {fmtDate(g.end)}</span></td>
                  <td><Badge status={g.status} /></td>
                  <td className="num">{moneyShort(g.amount)}</td>
                  <td style={{ minWidth: 110 }}><Progress value={g.utilised} max={g.received} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted">No grants recorded yet.</p>}
      </div>
    </>
  );
}

/* ---------------- Grants ---------------- */
const grantColumns: Column<Grant>[] = [
  { key: 'title', label: 'Grant', render: (r) => <><strong>{r.title}</strong><span className="cell-sub">{r.id} · {donorName(r.donor)}</span></> },
  { key: 'program', label: 'Program', render: (r) => <ProgramChip id={r.program} />, value: (r) => db.program(r.program)?.name },
  { key: 'amount', label: 'Sanctioned', align: 'num', render: (r) => <span className="money">{money(r.amount)}</span> },
  { key: 'received', label: 'Received', align: 'num', render: (r) => <span className="money">{money(r.received)}</span> },
  { key: 'util', label: 'Utilisation of receipts', value: (r) => (r.received ? r.utilised / r.received : 0), render: (r) => <div style={{ minWidth: 130 }}><Progress value={r.utilised} max={r.received} /></div> },
  { key: 'end', label: 'Period', render: (r) => <>{fmtDate(r.start)}<span className="cell-sub">to {fmtDate(r.end)}</span></> },
  { key: 'nextReport', label: 'Next report', render: (r) => (r.nextReport ? fmtDate(r.nextReport) : <span className="muted">—</span>) },
  { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
];

const grantExport: ExportColumn<Grant>[] = [
  { label: 'ID', value: (r) => r.id }, { label: 'Grant', value: (r) => r.title }, { label: 'Donor', value: (r) => donorName(r.donor) }, { label: 'Program', value: (r) => db.program(r.program)?.name },
  { label: 'Sanctioned (INR)', value: (r) => r.amount }, { label: 'Received (INR)', value: (r) => r.received }, { label: 'Utilised (INR)', value: (r) => r.utilised },
  { label: 'Balance (INR)', value: (r) => r.received - r.utilised }, { label: 'Utilisation %', value: (r) => pct(r.utilised, r.received) },
  { label: 'Start', value: (r) => r.start }, { label: 'End', value: (r) => r.end }, { label: 'Reporting', value: (r) => r.frequency }, { label: 'Next Report', value: (r) => r.nextReport }, { label: 'Status', value: (r) => r.status },
];

const grantFields = (): FieldDef[] => [
  { type: 'section', label: 'Grant' },
  { key: 'title', label: 'Grant title', required: true, span: 2 },
  { key: 'donor', label: 'Donor', type: 'select', options: donorOptions, required: true },
  { key: 'program', label: 'Program funded', type: 'select', options: programOptions(), required: true },
  { key: 'start', label: 'Start date', type: 'date', required: true },
  { key: 'end', label: 'End date', type: 'date', required: true, validate: (v, a) => (v && a.start && String(v) < a.start ? 'End date must be after start date.' : '') },
  { type: 'section', label: 'Finance (INR)' },
  { key: 'amount', label: 'Sanctioned amount', type: 'number', min: 0, required: true },
  { key: 'received', label: 'Received to date', type: 'number', min: 0, required: true, validate: (v, a) => (Number(v) > Number(a.amount) ? 'Cannot exceed the sanctioned amount.' : '') },
  { key: 'utilised', label: 'Utilised to date', type: 'number', min: 0, required: true, validate: (v, a) => (Number(v) > Number(a.received) ? 'Cannot exceed the amount received.' : '') },
  { key: 'status', label: 'Status', type: 'select', options: GRANT_STATUS, required: true },
  { type: 'section', label: 'Reporting' },
  { key: 'frequency', label: 'Reporting frequency', type: 'select', options: FREQ, required: true },
  { key: 'nextReport', label: 'Next report due', type: 'date' },
];

function GrantDetail({ r }: { r: Grant }) {
  return (
    <>
      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}><Badge status={r.status} /><ProgramChip id={r.program} /></div>
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div className="card kpi"><div className="kpi-label">Sanctioned</div><div className="kpi-value" style={{ fontSize: 20 }}>{moneyShort(r.amount)}</div></div>
        <div className="card kpi"><div className="kpi-label">Received</div><div className="kpi-value" style={{ fontSize: 20 }}>{moneyShort(r.received)}</div><div className="kpi-meta">{pct(r.received, r.amount)} of sanction</div></div>
        <div className="card kpi"><div className="kpi-label">Utilised</div><div className="kpi-value" style={{ fontSize: 20 }}>{moneyShort(r.utilised)}</div><div className="kpi-meta">{pct(r.utilised, r.received)} of receipts</div></div>
      </div>
      <dl className="dl">
        <dt>Donor</dt><dd>{donorName(r.donor)}</dd>
        <dt>Period</dt><dd>{fmtDate(r.start)} – {fmtDate(r.end)}</dd>
        <dt>Balance in hand</dt><dd>{money(r.received - r.utilised)}</dd>
        <dt>Pending from donor</dt><dd>{money(r.amount - r.received)}</dd>
        <dt>Reporting</dt><dd>{r.frequency}</dd>
        <dt>Next report due</dt><dd>{fmtDate(r.nextReport)}</dd>
      </dl>
    </>
  );
}

/* ---------------- Overview (KPIs, chart, due list) ---------------- */
function FundKpis() {
  const gs = auth.scoped('grants');
  const active = gs.filter((g) => g.status === 'Active');
  const sanctioned = sum(active, (g) => g.amount), received = sum(active, (g) => g.received), utilised = sum(active, (g) => g.utilised);
  const proposals = gs.filter((g) => g.status === 'Proposal');
  const pipeline = sum(proposals, (g) => g.amount);
  return (
    <div className="kpis">
      <KpiTiles items={[
        { label: 'Active grants', value: moneyShort(sanctioned), meta: `${active.length} grants from ${uniq(active.map((g) => g.donor)).length} donors`, icon: 'rupee' },
        { label: 'Received', value: moneyShort(received), meta: `${pct(received, sanctioned)} of sanctioned`, icon: 'download' },
        { label: 'Utilised', value: moneyShort(utilised), meta: `${pct(utilised, received)} of receipts · balance ${moneyShort(received - utilised)}`, icon: 'trend' },
        { label: 'Pipeline', value: moneyShort(pipeline), meta: `${proposals.length} proposals under review`, icon: 'donors' },
      ]} />
    </div>
  );
}

function DueReports() {
  const due = auth.scoped('grants').filter((g) => g.nextReport && g.status === 'Active').sort((a, b) => a.nextReport.localeCompare(b.nextReport)).slice(0, 5);
  const now = new Date(today()).getTime();
  return (
    <div className="card span-4">
      <div className="card-head"><div><h2>Donor reports due</h2><div className="sub">Next 5 reporting deadlines</div></div></div>
      <div className="card-body">
        <ul className="due-list">
          {due.length ? due.map((g) => {
            const days = Math.ceil((new Date(g.nextReport).getTime() - now) / 864e5);
            return (
              <li key={g.id}>
                <div className="due-date"><b>{g.nextReport.slice(8, 10)}</b><span>{MONTHS[+g.nextReport.slice(5, 7) - 1]}</span></div>
                <div className="t"><strong>{g.title}</strong><small>{donorName(g.donor)} · {g.frequency}</small></div>
                <span style={{ marginLeft: 'auto' }}>
                  {days < 0 ? <Badge tone="bad">Overdue</Badge> : days <= 14 ? <Badge tone="warn">{days} days</Badge> : <Badge tone="plain">{days} days</Badge>}
                </span>
              </li>
            );
          }) : <li className="muted">No upcoming reports.</li>}
        </ul>
      </div>
    </div>
  );
}

const activeGrants = () => auth.scoped('grants').filter((g) => g.status === 'Active').sort((a, b) => b.amount - a.amount);

function UtilChart() {
  return (
    <ChartCard
      className="span-8" module="donors" height="tall"
      title="Grant utilisation" sub="Active grants — sanctioned vs received vs utilised (INR)"
      build={() => {
        const d = activeGrants();
        return {
          type: 'bar', horizontal: true,
          data: {
            labels: d.map((g) => (g.title.length > 28 ? g.title.slice(0, 27) + '…' : g.title)),
            datasets: [
              { label: 'Sanctioned', data: d.map((g) => g.amount), backgroundColor: series(1) },
              { label: 'Received', data: d.map((g) => g.received), backgroundColor: series(2) },
              { label: 'Utilised', data: d.map((g) => g.utilised), backgroundColor: series(3) },
            ],
          },
          options: {
            scales: { x: { ticks: { callback: (v: unknown) => moneyShort(v) } } },
            plugins: { tooltip: { callbacks: { label: (c: { dataset: { label?: string }; parsed: { x: number } }) => ` ${c.dataset.label}: ${money(c.parsed.x)}` } } },
            datasets: { bar: { barPercentage: 0.85, categoryPercentage: 0.75 } },
          },
        };
      }}
      table={() => ({
        columns: [{ key: 'title', label: 'Grant' }, { key: 'amount', label: 'Sanctioned', num: true }, { key: 'received', label: 'Received', num: true }, { key: 'utilised', label: 'Utilised', num: true }],
        rows: activeGrants(),
      })}
    />
  );
}

/* ---------------- Page ---------------- */
type Tab = 'donors' | 'grants';

export default function DonorsPage() {
  const [params] = useSearchParams();
  // ?tab=grants or ?id=<grant id> opens the Grants tab; each crud auto-opens ?id= for its own collection
  const [tab, setTab] = useState<Tab>(() => (params.get('tab') === 'grants' || db.get('grants', params.get('id')) ? 'grants' : 'donors'));

  const donors = useCrud<Donor>({
    module: 'donors', collection: 'donors', entity: 'Donor', entityPlural: 'Donors', idPrefix: 'DNR', idWidth: 3, scoped: false,
    exportName: 'Donors', dateFilter: { key: 'since', label: 'Donor since' }, defaultSort: { key: 'name', dir: 'asc' },
    columns: donorColumns, exportColumns: donorExport,
    filters: [{ key: 'type', label: 'Type', options: donorTypes() }, { key: 'status', label: 'Status', options: DONOR_STATUS }],
    fields: donorFields,
    defaults: () => ({ type: 'CSR', status: 'Prospect', since: today() }),
    canDelete: (r) => (grantsOf(r.id).length ? `${r.name} has ${grantsOf(r.id).length} grant(s). Delete or reassign them first.` : true),
    detail: (r) => <DonorDetail r={r} />,
  });

  const grants = useCrud<Grant>({
    module: 'donors', collection: 'grants', entity: 'Grant', entityPlural: 'Grants', idPrefix: 'GRT', idWidth: 3,
    exportName: 'Grants', dateFilter: { key: 'start', label: 'Start date' }, formSize: 'lg', titleOf: (r) => r.title, defaultSort: { key: 'start', dir: 'desc' },
    searchKeys: (r) => `${r.id} ${r.title} ${donorName(r.donor)}`,
    columns: grantColumns, exportColumns: grantExport,
    filters: [
      { key: 'donor', label: 'Donor', options: donorOptions },
      { key: 'program', label: 'Program', options: programOptions() },
      { key: 'status', label: 'Status', options: GRANT_STATUS },
    ],
    fields: grantFields,
    defaults: () => ({ status: 'Proposal', frequency: 'Quarterly', received: 0, utilised: 0, start: today() }),
    toRecord: (v: FormValues) => ({ ...v, amount: Number(v.amount) || 0, received: Number(v.received) || 0, utilised: Number(v.utilised) || 0 }),
    detail: (r) => <GrantDetail r={r} />,
  });

  return (
    <>
      <PageHead
        title="Donors & Grants"
        sub="Funders, sanctioned grants, receipts, utilisation and donor reporting deadlines."
        actions={(
          <>
            <span className={`tab-actions ${tab !== 'donors' ? 'hidden' : ''}`}><CrudActions crud={donors} /></span>
            <span className={`tab-actions ${tab !== 'grants' ? 'hidden' : ''}`}><CrudActions crud={grants} /></span>
          </>
        )}
      />
      <FundKpis />
      <div className="grid grid-12" style={{ marginBottom: 18 }}>
        <UtilChart />
        <DueReports />
      </div>
      <div className="tabs" role="tablist">
        <button className={`tab ${tab === 'donors' ? 'active' : ''}`} role="tab" aria-selected={tab === 'donors'} onClick={() => setTab('donors')}>
          Donors <span className="count">{db.all('donors').length}</span>
        </button>
        <button className={`tab ${tab === 'grants' ? 'active' : ''}`} role="tab" aria-selected={tab === 'grants'} onClick={() => setTab('grants')}>
          Grants <span className="count">{auth.scoped('grants').length}</span>
        </button>
      </div>
      <section className={tab !== 'donors' ? 'hidden' : ''}><CrudTable crud={donors} /></section>
      <section className={tab !== 'grants' ? 'hidden' : ''}><CrudTable crud={grants} /></section>
    </>
  );
}
