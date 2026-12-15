/* Schools & Centres module — locations where programs run. */
import { Link } from 'react-router-dom';
import { db } from '@/store/db';
import { auth } from '@/store/auth';
import { fmtDate, groupBy, num, pct, sum, today } from '@/lib/util';
import { href } from '@/config/nav';
import { useCrud, CrudActions, CrudStats, CrudTable } from '@/components/crud/useCrud';
import { Badge, PageHead, ProgramChip } from '@/components/ui/display';
import { Icon } from '@/components/ui/Icon';
import type { Column } from '@/components/ui/DataTable';
import type { FieldDef, FormValues } from '@/components/ui/Form';
import type { ExportColumn } from '@/lib/export';
import type { School } from '@/types/models';
import './schools.css';

const TYPES = ['Primary School', 'Middle School', 'High School', 'Community Centre'];
const LIB = ['Not started', 'Set up', 'Functional'];

const benCount = (id: string) => db.all('beneficiaries').filter((b) => b.location === id).length;
const actCount = (id: string) => db.all('activities').filter((a) => a.location === id).length;
const lastVisit = (id: string) => db.all('reflections').filter((x) => x.location === id).map((x) => x.date).sort().pop() || '';
const programOptions = () => auth.programs().map((p) => ({ value: p.id, label: p.name }));

const fields = (v: FormValues): FieldDef[] => [
  { type: 'section', label: 'Identity' },
  { key: 'name', label: 'School / Centre name', required: true, placeholder: 'e.g. GMS Palam', span: 2 },
  { key: 'type', label: 'Type', type: 'select', options: TYPES, required: true },
  { key: 'program', label: 'Program', type: 'select', options: programOptions(), required: true },
  { type: 'section', label: 'Location' },
  { key: 'village', label: 'Village / Panchayat', required: true },
  { key: 'block', label: 'Block', type: 'select', options: db.data.masters.blocks, required: true },
  { key: 'district', label: 'District', required: true },
  { key: 'since', label: 'Program start date', type: 'date', max: today() },
  { type: 'section', label: v.type === 'Community Centre' ? 'Coordinator' : 'Head teacher' },
  { key: 'head', label: v.type === 'Community Centre' ? 'Coordinator name' : 'Head teacher name', required: true },
  { key: 'contact', label: 'Contact number', type: 'tel', pattern: '^[6-9]\\d{9}$', patternMsg: 'Enter a 10-digit mobile number.', maxlength: 10 },
  { type: 'section', label: 'Infrastructure' },
  { key: 'students', label: v.type === 'Community Centre' ? 'Girls registered at centre' : 'Students enrolled in school', type: 'number', min: 0, max: 5000 },
  { key: 'library', label: 'Library status', type: 'select', options: LIB, required: true },
  { key: 'computerLab', label: 'Computer lab', type: 'radio', options: ['Yes', 'No'] },
  { key: 'status', label: 'Status', type: 'radio', options: ['Active', 'Inactive'], required: true },
];

const columns: Column<School>[] = [
  { key: 'name', label: 'School / Centre', render: (r) => <span className="loc-name"><strong>{r.name}</strong><small>{r.id} · {r.type}</small></span> },
  { key: 'program', label: 'Program', render: (r) => <ProgramChip id={r.program} />, value: (r) => db.program(r.program)?.name },
  { key: 'block', label: 'Block', render: (r) => <>{r.block}<span className="cell-sub">{r.village}</span></> },
  { key: 'head', label: 'Head / Coordinator', render: (r) => <>{r.head}<span className="cell-sub">{r.contact || ''}</span></> },
  { key: 'students', label: 'Students', align: 'num', value: (r) => Number(r.students) || 0, render: (r) => num(r.students) },
  { key: 'benef', label: 'Beneficiaries', align: 'num', value: (r) => benCount(r.id), render: (r) => num(benCount(r.id)) },
  { key: 'library', label: 'Library', render: (r) => <Badge status={r.library} /> },
  { key: 'lastVisit', label: 'Last visit', value: (r) => lastVisit(r.id), render: (r) => (lastVisit(r.id) ? fmtDate(lastVisit(r.id)) : <span className="muted">No visits</span>) },
  { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
];

const exportColumns: ExportColumn<School>[] = [
  { label: 'Code', value: (r) => r.id }, { label: 'Name', value: (r) => r.name }, { label: 'Type', value: (r) => r.type }, { label: 'Program', value: (r) => db.program(r.program)?.name },
  { label: 'Village', value: (r) => r.village }, { label: 'Block', value: (r) => r.block }, { label: 'District', value: (r) => r.district }, { label: 'Head / Coordinator', value: (r) => r.head },
  { label: 'Contact', value: (r) => r.contact }, { label: 'Students', value: (r) => r.students }, { label: 'Beneficiaries', value: (r) => benCount(r.id) }, { label: 'Library', value: (r) => r.library },
  { label: 'Computer Lab', value: (r) => r.computerLab }, { label: 'Last Visit', value: (r) => lastVisit(r.id) }, { label: 'Status', value: (r) => r.status },
];

function SchoolDetail({ r }: { r: School }) {
  const bens = db.all('beneficiaries').filter((b) => b.location === r.id);
  const acts = db.all('activities').filter((a) => a.location === r.id);
  const visits = db.all('reflections').filter((x) => x.location === r.id);
  const drop = bens.filter((b) => b.status === 'Dropout').length;
  const isCentre = r.type === 'Community Centre';
  return (
    <>
      <div style={{ marginBottom: 14 }}><Badge status={r.status} /> <ProgramChip id={r.program} /> <span className="chip">{r.type}</span></div>
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginBottom: 6 }}>
        <div className="card kpi"><div className="kpi-label">Beneficiaries</div><div className="kpi-value">{bens.length}</div><div className="kpi-meta">{drop} dropouts</div></div>
        <div className="card kpi"><div className="kpi-label">Activity entries</div><div className="kpi-value">{acts.length}</div><div className="kpi-meta">FY 2026-27</div></div>
        <div className="card kpi"><div className="kpi-label">Visits logged</div><div className="kpi-value">{visits.length}</div><div className="kpi-meta">reflections</div></div>
      </div>
      <div className="detail-section">
        <h3>Details</h3>
        <dl className="dl">
          <dt>Village</dt><dd>{r.village}</dd>
          <dt>Block / District</dt><dd>{r.block}, {r.district}</dd>
          <dt>{isCentre ? 'Coordinator' : 'Head Master'}</dt><dd>{r.head}</dd>
          <dt>Contact</dt><dd>{r.contact ? <a href={`tel:${r.contact}`}>{r.contact}</a> : '—'}</dd>
          <dt>Students</dt><dd>{num(r.students)}</dd>
          <dt>Library</dt><dd><Badge status={r.library} /></dd>
          <dt>Computer lab</dt><dd>{r.computerLab || 'No'}</dd>
          <dt>In program since</dt><dd>{fmtDate(r.since)}</dd>
        </dl>
      </div>
      <div className="detail-section">
        <h3>Recent visits</h3>
        {visits.length ? (
          <ul className="list-plain">
            {visits.slice(0, 4).map((x) => (
              <li key={x.id}><strong>{fmtDate(x.date)}</strong> · {x.facilitator} · {x.agenda}<div className="muted" style={{ fontSize: 12.5 }}>{x.happened}</div></li>
            ))}
          </ul>
        ) : <p className="muted">No session reflections logged yet.</p>}
      </div>
      {auth.can('beneficiaries') && (
        <div className="detail-section">
          <Link className="btn btn-sm" to={href('beneficiaries', { location: r.id })}><Icon name="beneficiaries" />View {bens.length} beneficiaries</Link>
        </div>
      )}
    </>
  );
}

export default function SchoolsPage() {
  const crud = useCrud<School>({
    module: 'schools', collection: 'schools', entity: 'School / Centre', entityPlural: 'Schools & Centres', idPrefix: 'LOC', idWidth: 3,
    columns, exportColumns, fields, formSize: 'lg', exportName: 'Schools and Centres',
    dateFilter: { key: 'since', label: 'Joined' }, searchPlaceholder: 'Search by name, village, head master…',
    titleOf: (r) => r.name, defaultSort: { key: 'name', dir: 'asc' },
    searchKeys: (r) => `${r.id} ${r.name} ${r.village} ${r.block} ${r.head}`,
    urlFilters: ['program', 'type', 'block'],
    filters: [
      { key: 'program', label: 'Program', options: programOptions() },
      { key: 'type', label: 'Type', options: TYPES },
      { key: 'block', label: 'Block', options: db.data.masters.blocks },
      { key: 'library', label: 'Library', options: LIB },
      { key: 'status', label: 'Status', options: ['Active', 'Inactive'] },
    ],
    defaults: () => ({ type: 'Primary School', district: 'South West Delhi', status: 'Active', library: 'Not started', computerLab: 'No', since: today(), program: auth.programIds().length === 1 ? auth.programIds()[0] : '' }),
    validate: (v, ex) => (db.all('schools').some((s) => s.id !== ex?.id && s.name.toLowerCase() === String(v.name).trim().toLowerCase() && s.program === v.program)
      ? { key: 'name', msg: 'A location with this name already exists in the program.' } : null),
    canDelete: (r) => (benCount(r.id) || actCount(r.id) ? `${r.name} has ${benCount(r.id)} beneficiaries and ${actCount(r.id)} activity entries linked. Mark it Inactive instead.` : true),
    stats: (rows) => [
      { label: 'Total locations', value: num(rows.length), meta: `${rows.filter((r) => r.status === 'Active').length} active`, icon: 'schools' },
      { label: 'Schools', value: num(rows.filter((r) => r.type !== 'Community Centre').length), meta: `${rows.filter((r) => r.type === 'Middle School').length} middle · ${rows.filter((r) => r.type === 'Primary School').length} primary`, icon: 'book' },
      { label: 'Community centres', value: num(rows.filter((r) => r.type === 'Community Centre').length), meta: 'Adolescent girls program villages', icon: 'pin' },
      { label: 'Functional libraries', value: num(rows.filter((r) => r.library === 'Functional').length), meta: `${pct(rows.filter((r) => r.library === 'Functional').length, rows.length)} of locations`, icon: 'checkCircle' },
    ],
    detail: (r) => <SchoolDetail r={r} />,
  });

  // block summary cards double as a quick block filter
  const blockSel = crud.table.f.block || '';
  const byBlock = groupBy(auth.scoped('schools'), (r) => r.block);

  return (
    <>
      <PageHead title="Schools & Centres" sub="Government schools and village community centres where programs run." actions={<CrudActions crud={crud} />} />
      <CrudStats crud={crud} />
      <div className="block-cards">
        {Object.keys(byBlock).sort().map((b) => (
          <button key={b} className={`block-card ${blockSel === b ? 'on' : ''}`} onClick={() => crud.table.setFilter('block', blockSel === b ? '' : b)}>
            <strong>{b}</strong><b>{byBlock[b].length}</b><span>{num(sum(byBlock[b], (x) => benCount(x.id)))} beneficiaries</span>
          </button>
        ))}
      </div>
      <CrudTable crud={crud} />
    </>
  );
}
