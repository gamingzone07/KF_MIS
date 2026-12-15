/* Field Activities module — monthly indicator entry with verification workflow */
import { db } from '@/store/db';
import { auth } from '@/store/auth';
import { MONTHS_FULL, fmtDate, monthLabel, num, pct, sum, today, uniq } from '@/lib/util';
import { useCrud, CrudActions, CrudStats, CrudTable } from '@/components/crud/useCrud';
import { Badge, PageHead, ProgramChip, Who } from '@/components/ui/display';
import { toast } from '@/components/ui/toast';
import type { Column, RowAction } from '@/components/ui/DataTable';
import type { FieldDef, FormValues } from '@/components/ui/Form';
import type { ExportColumn } from '@/lib/export';
import type { Activity } from '@/types/models';
import './activities.css';

const STATUSES = ['Draft', 'Submitted', 'Verified'];
const programOptions = () => auth.programs().map((p) => ({ value: p.id, label: p.name }));
const locationOptions = (pid?: string) => db.all('schools').filter((s) => (!pid || s.program === pid) && auth.inScope(s)).map((s) => ({ value: s.id, label: s.name }));
const myName = () => auth.user()?.name ?? '';
// Verification is a supervisory step — reserved for admin, program and M&E roles
const canVerify = () => auth.can('activities', 'edit') && ['super_admin', 'program_manager', 'me_officer'].includes(auth.role()?.id ?? '');

const countTotal = (r: Activity) => {
  const p = db.program(r.program);
  if (!p) return 0;
  return sum(p.indicators.filter((i) => i.kind === 'count'), (i) => r.values[i.key]);
};

function TopIndicators({ r, n = 3 }: { r: Activity; n?: number }) {
  const p = db.program(r.program);
  const list = p
    ? p.indicators.map((i) => ({ l: i.label, v: r.values[i.key] || 0, k: i.kind })).filter((x) => x.v)
      .sort((a, b) => (a.k === b.k ? b.v - a.v : a.k === 'count' ? -1 : 1)).slice(0, n)
    : [];
  return (
    <div className="ind-summary">
      {list.length ? list.map((x) => <span key={x.l} className="chip">{x.l.replace(/\s*\(.*\)/, '')} <b>{num(x.v)}</b></span>) : <span className="muted">No activity counts</span>}
    </div>
  );
}

const fields = (v: FormValues): FieldDef[] => {
  const p = db.program(v.program);
  const verify = canVerify();
  return [
    { type: 'section', label: 'Visit details' },
    { key: 'date', label: v.program === 'AGP' ? 'Entry date (month being reported)' : 'Activity date', type: 'date', required: true, max: today(),
      help: v.program === 'AGP' ? 'AGP: one entry per village per month — enter the month’s totals.' : '' },
    { key: 'program', label: 'Program', type: 'select', options: programOptions(), required: true, rerender: true, onChange: (vals) => { vals.location = ''; vals.facilitator = auth.programIds().length === 1 ? myName() : ''; } },
    { key: 'location', label: p ? (p.locationType === 'School' ? 'School' : 'Village / Centre') : 'School / Centre', type: 'select', options: () => locationOptions(v.program), required: true, disabled: !p, placeholder: p ? 'Select…' : 'Select a program first' },
    { key: 'facilitator', label: 'Facilitator', type: 'select', options: p ? p.facilitators : [], required: true, disabled: !p },
    ...(p ? [
      { type: 'section', label: p.id === 'AGP' ? `${p.name} KPIs — monthly totals for this village` : `${p.name} indicators — enter counts for this visit` } as FieldDef,
      ...p.indicators.map((i): FieldDef => ({ key: 'ind_' + i.key, label: i.label, type: 'number', min: 0, max: i.kind === 'metric' ? 100000 : 1000, placeholder: '0', help: i.kind === 'metric' ? 'Reading metric (not counted in activity totals)' : '' })),
    ] : []),
    { type: 'section', label: 'Submission' },
    { key: 'status', label: 'Status', type: 'radio', options: verify ? STATUSES : ['Draft', 'Submitted'], required: true, help: verify ? '' : 'Entries are verified by the M&E team after submission.' },
    { key: 'remarks', label: 'Remarks', type: 'textarea', span: 2, placeholder: 'Anything notable — support received, attendance, challenges…' },
  ];
};

const columns: Column<Activity>[] = [
  { key: 'date', label: 'Date', render: (r) => <><strong>{fmtDate(r.date)}</strong><span className="cell-sub">{r.id}</span></> },
  { key: 'program', label: 'Program', render: (r) => <ProgramChip id={r.program} />, value: (r) => db.program(r.program)?.name },
  { key: 'location', label: 'School / Centre', value: (r) => db.locationName(r.location) },
  { key: 'facilitator', label: 'Facilitator', render: (r) => <Who name={r.facilitator} /> },
  { key: 'summary', label: 'Highlights', sortable: false, render: (r) => <TopIndicators r={r} />, value: () => '', export: false },
  { key: 'total', label: 'Activities', align: 'num', value: countTotal, render: (r) => num(countTotal(r)) },
  { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
];

// Export: one column per indicator across all programs in scope — one row per entry
const exportColumns = (): ExportColumn<Activity>[] => {
  const cols: ExportColumn<Activity>[] = [
    { label: 'ID', value: (r) => r.id }, { label: 'Date', value: (r) => r.date }, { label: 'Month', value: (r) => MONTHS_FULL[+r.date.slice(5, 7) - 1] }, { label: 'Year', value: (r) => r.date.slice(0, 4) },
    { label: 'Program', value: (r) => db.program(r.program)?.name }, { label: 'School / Centre', value: (r) => db.locationName(r.location) }, { label: 'Facilitator', value: (r) => r.facilitator },
  ];
  auth.programs().forEach((p) => p.indicators.forEach((i) => cols.push({ label: `${p.id} – ${i.label}`, value: (r) => (r.program === p.id ? r.values[i.key] || 0 : '') })));
  cols.push({ label: 'Total Activities', value: countTotal }, { label: 'Status', value: (r) => r.status }, { label: 'Remarks', value: (r) => r.remarks });
  return cols;
};

const pdfColumns: ExportColumn<Activity>[] = [
  { label: 'ID', value: (r) => r.id }, { label: 'Date', value: (r) => fmtDate(r.date) }, { label: 'Program', value: (r) => db.program(r.program)?.name },
  { label: 'School / Centre', value: (r) => db.locationName(r.location) }, { label: 'Facilitator', value: (r) => r.facilitator },
  { label: 'Activities', value: countTotal }, { label: 'Status', value: (r) => r.status }, { label: 'Remarks', value: (r) => r.remarks },
];

function ActivityDetail({ r }: { r: Activity }) {
  const p = db.program(r.program);
  return (
    <>
      <div style={{ marginBottom: 14 }}><Badge status={r.status} /> <ProgramChip id={r.program} /></div>
      <dl className="dl">
        <dt>Date</dt><dd>{fmtDate(r.date)}</dd><dt>School / Centre</dt><dd>{db.locationName(r.location)}</dd>
        <dt>Facilitator</dt><dd>{r.facilitator}</dd><dt>Entered by</dt><dd>{r.createdBy || r.facilitator}</dd>
      </dl>
      <div className="detail-section">
        <h3>Indicators</h3>
        <table className="table compact ind-table">
          <thead><tr><th>Indicator</th><th>Value</th></tr></thead>
          <tbody>
            {(p?.indicators || []).map((i) => (
              <tr key={i.key}><td>{i.label}{i.kind === 'metric' && <> <span className="muted">(metric)</span></>}</td><td className="num">{num(r.values[i.key] || 0)}</td></tr>
            ))}
          </tbody>
          <tfoot><tr><td>Total activities</td><td className="num ind-total">{num(countTotal(r))}</td></tr></tfoot>
        </table>
      </div>
      {r.remarks && <div className="detail-section"><h3>Remarks</h3><div className="quote">{r.remarks}</div></div>}
    </>
  );
}

function setStatus(ids: string[], status: 'Verified' | 'Submitted') {
  if (!ids.length) return toast('Nothing to update.', 'info');
  ids.forEach((id) => db.update('activities', id, { status }, db.locationName(db.get('activities', id)?.location), status));
  toast(`${ids.length} entr${ids.length === 1 ? 'y' : 'ies'} ${status.toLowerCase()}`);
}

const STEPS: [string, string][] = [['Draft', 'Saved, not yet submitted'], ['Submitted', 'Awaiting M&E verification'], ['Verified', 'Approved for reporting']];

export default function ActivitiesPage() {
  const verify = canVerify();
  const crud = useCrud<Activity>({
    module: 'activities', collection: 'activities', entity: 'Activity Entry', entityPlural: 'Activity Entries', idPrefix: 'ACT',
    columns, exportColumns, fields, dateFilter: { key: 'date', label: 'Date' }, pdfColumns,
    formSize: 'lg', exportName: 'Field Activities', pdfTitle: 'Field Activity Register',
    titleOf: (r) => `${db.locationName(r.location)} · ${fmtDate(r.date)}`, defaultSort: { key: 'date', dir: 'desc' },
    searchPlaceholder: 'Search by school, facilitator, remarks…',
    searchKeys: (r) => `${r.id} ${db.locationName(r.location)} ${r.facilitator} ${r.remarks}`,
    urlFilters: ['status', 'program', 'facilitator'],
    filters: [
      { key: 'program', label: 'Program', options: programOptions() },
      { key: 'facilitator', label: 'Facilitator', options: uniq(auth.programs().flatMap((p) => p.facilitators)).sort() },
      { key: 'status', label: 'Status', options: STATUSES },
    ],
    defaults: () => {
      const pid = auth.programIds().length === 1 ? auth.programIds()[0] : '';
      const p = db.program(pid);
      return { date: today(), program: pid, status: 'Submitted', facilitator: p && p.facilitators.includes(myName()) ? myName() : '' };
    },
    toForm: (r) => { const f: FormValues = { ...r }; Object.entries(r.values || {}).forEach(([k, v]) => { f['ind_' + k] = v; }); return f; },
    toRecord: (v, existing) => {
      const p = db.program(v.program);
      const values: Record<string, number> = {};
      p?.indicators.forEach((i) => { values[i.key] = Number(v['ind_' + i.key]) || 0; });
      const rest: FormValues = {};
      Object.keys(v).filter((k) => !k.startsWith('ind_')).forEach((k) => { rest[k] = v[k]; });
      return { ...rest, values, createdBy: existing ? existing.createdBy : myName() } as Partial<Activity>;
    },
    validate: (v, existing) => {
      const p = db.program(v.program);
      if (p && p.indicators.every((i) => !Number(v['ind_' + i.key]))) return 'Enter at least one indicator value.';
      // AGP reports one entry per village per month (AGP MIS spec)
      if (v.program === 'AGP' && v.date && v.location) {
        const dup = db.all('activities').find((a) => a.id !== existing?.id && a.program === 'AGP' && a.location === v.location && a.date.slice(0, 7) === String(v.date).slice(0, 7));
        if (dup) return { key: 'date', msg: `${db.locationName(v.location)} already has an entry for this month (${dup.id}) — edit that one instead.` };
      }
      return null;
    },
    canEdit: (r) => verify || r.status !== 'Verified',
    stats: (rows) => {
      const total = sum(rows, countTotal);
      const verified = rows.filter((r) => r.status === 'Verified').length;
      const monthRows = rows.filter((r) => r.date.startsWith(today().slice(0, 7)));
      return [
        { label: 'Entries logged', value: num(rows.length), meta: `${uniq(rows.map((r) => r.location)).length} locations covered`, icon: 'activities' },
        { label: 'Activities conducted', value: num(total), meta: 'sum of count indicators', icon: 'trend' },
        { label: 'This month', value: num(monthRows.length), meta: `${num(sum(monthRows, countTotal))} activities in ${monthLabel(today().slice(0, 7))}`, icon: 'calendar' },
        { label: 'Verified', value: pct(verified, rows.length), meta: `${rows.length - verified} pending verification`, icon: 'checkCircle' },
      ];
    },
    rowActionsExtra: (r) => {
      const a: RowAction<Activity>[] = [];
      if (verify && r.status === 'Submitted') a.push({ icon: 'check', title: 'Verify entry', onClick: (row) => setStatus([row.id], 'Verified') });
      if (auth.can('activities', 'edit') && r.status === 'Draft') a.push({ icon: 'upload', title: 'Submit for verification', onClick: (row) => setStatus([row.id], 'Submitted') });
      return a;
    },
    bulkActions: verify ? [{
      label: 'Verify selected', icon: 'check',
      onClick: (ids) => { setStatus(ids.filter((id) => db.get('activities', id)?.status !== 'Verified'), 'Verified'); crud.table.clearSel(); },
    }] : [],
    detail: (r) => <ActivityDetail r={r} />,
  });

  // workflow steps double as a status filter
  const all = auth.scoped('activities');
  const cur = crud.table.f.status || '';

  return (
    <>
      <PageHead title="Field Activities" sub="Monthly activity entries per school or centre, with indicator counts for each program." actions={<CrudActions crud={crud} />} />
      <CrudStats crud={crud} />
      <div className="workflow card">
        {STEPS.map(([s, d]) => (
          <button key={s} className={`wf-step ${cur === s ? 'on' : ''}`} onClick={() => crud.table.setFilter('status', cur === s ? '' : s)}>
            <span className="n">{all.filter((r) => r.status === s).length}</span>
            <span><strong>{s}</strong><span>{d}</span></span>
          </button>
        ))}
      </div>
      <CrudTable crud={crud} />
    </>
  );
}
