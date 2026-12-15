/* Schools & Centres module — locations where programs run.
   AGP village centres get their own fields: a 2-letter centre code (used in girls' roll codes,
   e.g. BK2501), panchayat, community facilitator (CF) and peer leaders. Library / computer-lab
   fields belong to the school programs and are hidden for AGP. */
import { Link } from 'react-router-dom';
import { db } from '@/store/db';
import { auth } from '@/store/auth';
import { fmtDate, groupBy, num, pct, sum, today, uniq } from '@/lib/util';
import { href } from '@/config/nav';
import { useCrud, CrudActions, CrudStats, CrudTable } from '@/components/crud/useCrud';
import { Badge, PageHead, ProgramChip } from '@/components/ui/display';
import { Icon } from '@/components/ui/Icon';
import type { Column } from '@/components/ui/DataTable';
import type { FieldDef, FormValues } from '@/components/ui/Form';
import type { ExportColumn } from '@/lib/export';
import type { School } from '@/types/models';
import './schools.css';

const AGP = 'AGP';
const TYPES = ['Primary School', 'Middle School', 'High School', 'Community Centre'];
const LIB = ['Not started', 'Set up', 'Functional'];

const benCount = (id: string) => db.all('beneficiaries').filter((b) => b.location === id).length;
const enrolledCount = (id: string) => db.all('beneficiaries').filter((b) => b.location === id && (b.status === 'Enrolled' || b.status === 'Re-enrolled')).length;
/** AGP: girls enrolled now (live); schools: students enrolled in the school (typed in). */
const studentsOf = (r: School) => (r.program === AGP ? enrolledCount(r.id) : Number(r.students) || 0);
const actCount = (id: string) => db.all('activities').filter((a) => a.location === id).length;
const lastVisit = (id: string) => db.all('reflections').filter((x) => x.location === id).map((x) => x.date).sort().pop() || '';
const programOptions = () => auth.programs().map((p) => ({ value: p.id, label: p.name }));
/** Only AGP is visible to this user → hide school-only columns, filters and cards. */
const agpOnly = () => auth.programIds().every((p) => p === AGP);
const agpCentres = () => db.all('schools').filter((s) => s.program === AGP);
const agpBlocks = () => uniq([...agpCentres().map((s) => s.block), db.data.masters.blocks[0]].filter(Boolean));
const agpDistrict = () => agpCentres()[0]?.district || 'Gaya';

/** Switching to AGP fills in the centre defaults; switching away restores school defaults. */
function onProgram(vals: FormValues) {
  if (vals.program === AGP) {
    vals.type = 'Community Centre';
    vals.district = agpDistrict();
    if (!agpBlocks().includes(String(vals.block))) vals.block = agpBlocks()[0];
  } else if (vals.type === 'Community Centre') vals.type = 'Primary School';
}

const fields = (v: FormValues): FieldDef[] => {
  if (v.program === AGP) {
    const cfs = db.program(AGP)?.facilitators ?? [];
    return [
      { type: 'section', label: 'Centre' },
      { key: 'name', label: 'Village / centre name', required: true, placeholder: 'e.g. Bakaipur' },
      { key: 'code', label: 'Centre code', required: true, maxlength: 2, pattern: '^[A-Za-z]{2}$', patternMsg: 'Two letters, e.g. BK.',
        placeholder: 'e.g. BK', help: 'Two letters — the start of every girl’s roll code here (BK2501, BK2502 …). Can’t be changed later.', disabled: !!v.id },
      { key: 'program', label: 'Program', type: 'select', options: programOptions(), required: true, onChange: onProgram },
      { key: 'status', label: 'Status', type: 'radio', options: ['Active', 'Inactive'], required: true },
      { type: 'section', label: 'Location' },
      { key: 'panchayat', label: 'Panchayat', required: true },
      { key: 'village', label: 'Village / tola', placeholder: 'If different from the centre name' },
      { key: 'block', label: 'Block', type: 'select', options: agpBlocks(), required: true },
      { key: 'district', label: 'District', required: true },
      { key: 'since', label: 'Centre start date', type: 'date', max: today() },
      { type: 'section', label: 'People' },
      { key: 'facilitator', label: 'Community facilitator (CF)', type: 'select', options: cfs, required: true },
      { key: 'contact', label: 'CF contact number', type: 'tel', pattern: '^[6-9]\\d{9}$', patternMsg: 'Enter a 10-digit mobile number.', maxlength: 10 },
      { key: 'peerLeadersText', label: 'Peer leaders', span: 2, placeholder: 'e.g. Khushi Kumari, Muskan Kumari', help: 'Names separated by commas — the target is 2 per centre.' },
    ];
  }
  return [
    { type: 'section', label: 'Identity' },
    { key: 'name', label: 'School / Centre name', required: true, placeholder: 'e.g. GMS Palam', span: 2 },
    { key: 'type', label: 'Type', type: 'select', options: TYPES, required: true },
    { key: 'program', label: 'Program', type: 'select', options: programOptions(), required: true, onChange: onProgram },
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
};

const allColumns: Column<School>[] = [
  { key: 'name', label: 'School / Centre', render: (r) => <span className="loc-name"><strong>{r.code && <span className="agp-roll loc-code">{r.code}</span>}{r.name}</strong><small>{r.id} · {r.type}{r.panchayat ? ` · ${r.panchayat} panchayat` : ''}</small></span> },
  { key: 'program', label: 'Program', render: (r) => <ProgramChip id={r.program} />, value: (r) => db.program(r.program)?.name },
  { key: 'block', label: 'Block', render: (r) => <>{r.block}<span className="cell-sub">{r.district}</span></> },
  { key: 'head', label: 'Coordinator / CF', render: (r) => <>{r.facilitator || r.head}<span className="cell-sub">{r.peerLeaders?.length ? `PL ${r.peerLeaders.join(', ')}` : r.contact || ''}</span></> },
  { key: 'students', label: 'Enrolled', align: 'num', value: studentsOf, render: (r) => num(studentsOf(r)) },
  { key: 'benef', label: 'Registered', align: 'num', value: (r) => benCount(r.id), render: (r) => num(benCount(r.id)) },
  { key: 'library', label: 'Library', render: (r) => <Badge status={r.library} /> },
  { key: 'lastVisit', label: 'Last visit', value: (r) => lastVisit(r.id), render: (r) => (lastVisit(r.id) ? fmtDate(lastVisit(r.id)) : <span className="muted">No visits</span>) },
  { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
];

const exportColumns: ExportColumn<School>[] = [
  { label: 'ID', value: (r) => r.id }, { label: 'Centre code', value: (r) => r.code }, { label: 'Name', value: (r) => r.name }, { label: 'Type', value: (r) => r.type },
  { label: 'Program', value: (r) => db.program(r.program)?.name }, { label: 'Panchayat', value: (r) => r.panchayat }, { label: 'Village', value: (r) => r.village },
  { label: 'Block', value: (r) => r.block }, { label: 'District', value: (r) => r.district }, { label: 'Coordinator / CF', value: (r) => r.facilitator || r.head },
  { label: 'Peer leaders', value: (r) => r.peerLeaders?.join(', ') }, { label: 'Contact', value: (r) => r.contact }, { label: 'Enrolled', value: (r) => studentsOf(r) },
  { label: 'Girls / students registered', value: (r) => benCount(r.id) }, { label: 'Library', value: (r) => (r.program === AGP ? '' : r.library) },
  { label: 'Computer Lab', value: (r) => (r.program === AGP ? '' : r.computerLab) }, { label: 'Last Visit', value: (r) => lastVisit(r.id) }, { label: 'Status', value: (r) => r.status },
];

function SchoolDetail({ r }: { r: School }) {
  const bens = db.all('beneficiaries').filter((b) => b.location === r.id);
  const acts = db.all('activities').filter((a) => a.location === r.id);
  const visits = db.all('reflections').filter((x) => x.location === r.id);
  const drop = bens.filter((b) => b.status === 'Dropout').length;
  const isAgp = r.program === AGP;
  const isCentre = r.type === 'Community Centre';
  return (
    <>
      <div style={{ marginBottom: 14 }}><Badge status={r.status} /> <ProgramChip id={r.program} /> <span className="chip">{r.type}</span> {r.code && <span className="chip">Code {r.code}</span>}</div>
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginBottom: 6 }}>
        <div className="card kpi"><div className="kpi-label">{isAgp ? 'Girls registered' : 'Beneficiaries'}</div><div className="kpi-value">{bens.length}</div><div className="kpi-meta">{drop} dropouts</div></div>
        <div className="card kpi"><div className="kpi-label">{isAgp ? 'Monthly entries' : 'Activity entries'}</div><div className="kpi-value">{acts.length}</div><div className="kpi-meta">all time</div></div>
        <div className="card kpi"><div className="kpi-label">Visits logged</div><div className="kpi-value">{visits.length}</div><div className="kpi-meta">session reflections</div></div>
      </div>
      <div className="detail-section">
        <h3>Details</h3>
        <dl className="dl">
          {isAgp ? (
            <>
              <dt>Centre code</dt><dd><strong>{r.code || '—'}</strong>{r.code && <span className="muted"> · roll codes {r.code}25xx, {r.code}26xx …</span>}</dd>
              <dt>Panchayat · Block · District</dt><dd>{[r.panchayat, r.block, r.district].filter(Boolean).join(' · ') || '—'}</dd>
              <dt>Community facilitator</dt><dd>{r.facilitator || r.head || '—'}</dd>
              <dt>Peer leaders</dt><dd>{r.peerLeaders?.join(', ') || '—'}</dd>
              <dt>Contact</dt><dd>{r.contact ? <a href={`tel:${r.contact}`}>{r.contact}</a> : '—'}</dd>
              <dt>Girls enrolled</dt><dd>{num(enrolledCount(r.id))} <span className="muted">· target 15–20</span></dd>
            </>
          ) : (
            <>
              <dt>Village</dt><dd>{r.village}</dd>
              <dt>Block / District</dt><dd>{r.block}, {r.district}</dd>
              <dt>{isCentre ? 'Coordinator' : 'Head Master'}</dt><dd>{r.head}</dd>
              <dt>Contact</dt><dd>{r.contact ? <a href={`tel:${r.contact}`}>{r.contact}</a> : '—'}</dd>
              <dt>Students</dt><dd>{num(r.students)}</dd>
              <dt>Library</dt><dd><Badge status={r.library} /></dd>
              <dt>Computer lab</dt><dd>{r.computerLab || 'No'}</dd>
            </>
          )}
          <dt>In program since</dt><dd>{fmtDate(r.since)}</dd>
        </dl>
        {r.sampleFields?.length ? <p className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>Sample values (not from the registry): {r.sampleFields.join(', ')}.</p> : null}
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
          <Link className="btn btn-sm" to={href('beneficiaries', { location: r.id })}><Icon name="beneficiaries" />View {bens.length} {isAgp ? 'girls' : 'beneficiaries'}</Link>
        </div>
      )}
    </>
  );
}

export default function SchoolsPage() {
  const onlyAgp = agpOnly();
  const columns = onlyAgp ? allColumns.filter((c) => c.key !== 'library') : allColumns;
  const crud = useCrud<School>({
    module: 'schools', collection: 'schools', entity: onlyAgp ? 'Centre' : 'School / Centre', entityPlural: 'Schools & Centres', idPrefix: 'LOC', idWidth: 3,
    columns, exportColumns, fields, formSize: 'lg', exportName: 'Schools and Centres',
    dateFilter: { key: 'since', label: 'Joined' }, searchPlaceholder: onlyAgp ? 'Search by centre, code, panchayat, CF…' : 'Search by name, village, head master…',
    titleOf: (r) => r.name, defaultSort: { key: 'name', dir: 'asc' },
    searchKeys: (r) => `${r.id} ${r.code || ''} ${r.name} ${r.village} ${r.panchayat || ''} ${r.block} ${r.head} ${r.facilitator || ''} ${(r.peerLeaders || []).join(' ')}`,
    urlFilters: ['program', 'type', 'block'],
    filters: [
      { key: 'program', label: 'Program', options: programOptions() },
      ...(onlyAgp ? [] : [{ key: 'type', label: 'Type', options: TYPES }]),
      { key: 'block', label: 'Block', options: onlyAgp ? agpBlocks() : db.data.masters.blocks },
      ...(onlyAgp ? [] : [{ key: 'library', label: 'Library', options: LIB }]),
      { key: 'status', label: 'Status', options: ['Active', 'Inactive'] },
    ],
    defaults: () => {
      const pid = auth.programIds().length === 1 ? auth.programIds()[0] : '';
      const v: FormValues = { type: 'Primary School', district: 'South West Delhi', status: 'Active', library: 'Not started', computerLab: 'No', since: today(), program: pid };
      if (pid === AGP) onProgram(v);
      return v;
    },
    toForm: (r) => ({ ...r, peerLeadersText: (r.peerLeaders || []).join(", ") } as unknown as FormValues),
    toRecord: (v, existing) => {
      if (v.program !== AGP) { const { peerLeadersText: _p, ...rest } = v; return rest as Partial<School>; }
      const { peerLeadersText, ...rest } = v;
      return {
        ...rest,
        type: 'Community Centre',
        code: existing?.code || String(v.code || '').trim().toUpperCase(),
        village: String(v.village || '').trim() || String(v.name).trim(),
        head: String(v.facilitator || ''),
        peerLeaders: String(peerLeadersText || '').split(',').map((s) => s.trim()).filter(Boolean),
        library: existing?.library || 'Not started', computerLab: 'No',
      } as Partial<School>;
    },
    validate: (v, ex) => {
      if (db.all('schools').some((s) => s.id !== ex?.id && s.name.toLowerCase() === String(v.name).trim().toLowerCase() && s.program === v.program)) return { key: 'name', msg: 'A location with this name already exists in the program.' };
      if (v.program === AGP && !ex) {
        const code = String(v.code || '').trim().toUpperCase();
        const clash = agpCentres().find((s) => (s.code || '').toUpperCase() === code);
        if (clash) return { key: 'code', msg: `Code ${code} is already used by ${clash.name}. Pick another.` };
      }
      return null;
    },
    canDelete: (r) => (benCount(r.id) || actCount(r.id) ? `${r.name} has ${benCount(r.id)} beneficiaries and ${actCount(r.id)} activity entries linked. Mark it Inactive instead.` : true),
    stats: (rows) => onlyAgp ? [
      { label: 'AGP centres', value: num(rows.length), meta: `${rows.filter((r) => r.status === 'Active').length} active · target ${(db.program(AGP)?.targets as { centres?: number } | undefined)?.centres ?? 11}`, icon: 'schools' },
      { label: 'Girls registered', value: num(sum(rows, (r) => benCount(r.id))), meta: `across ${rows.length} centres`, icon: 'beneficiaries' },
      { label: 'Community facilitators', value: num(uniq(rows.map((r) => r.facilitator).filter(Boolean)).length), meta: 'CFs assigned to centres', icon: 'user' },
      { label: 'Peer leaders', value: num(sum(rows, (r) => r.peerLeaders?.length ?? 0)), meta: `target ${rows.length * 2} (2 per centre)`, icon: 'users' },
    ] : [
      { label: 'Total locations', value: num(rows.length), meta: `${rows.filter((r) => r.status === 'Active').length} active`, icon: 'schools' },
      { label: 'Schools', value: num(rows.filter((r) => r.type !== 'Community Centre').length), meta: `${rows.filter((r) => r.type === 'Middle School').length} middle · ${rows.filter((r) => r.type === 'Primary School').length} primary`, icon: 'book' },
      { label: 'Community centres', value: num(rows.filter((r) => r.type === 'Community Centre').length), meta: 'Adolescent girls program villages', icon: 'pin' },
      { label: 'Functional libraries', value: num(rows.filter((r) => r.library === 'Functional').length), meta: `${pct(rows.filter((r) => r.library === 'Functional').length, rows.length)} of locations`, icon: 'checkCircle' },
    ],
    detail: (r) => <SchoolDetail r={r} />,
  });

  // block summary cards double as a quick block filter (only useful with more than one block)
  const blockSel = crud.table.f.block || '';
  const byBlock = groupBy(auth.scoped('schools'), (r) => r.block);
  const blocks = Object.keys(byBlock).sort();

  return (
    <>
      <PageHead title="Schools & Centres" sub={onlyAgp ? 'AGP village centres — centre codes, community facilitators and peer leaders.' : 'Government schools and village community centres where programs run.'} actions={<CrudActions crud={crud} />} />
      <CrudStats crud={crud} />
      {blocks.length > 1 && (
        <div className="block-cards">
          {blocks.map((b) => (
            <button key={b} className={`block-card ${blockSel === b ? 'on' : ''}`} onClick={() => crud.table.setFilter('block', blockSel === b ? '' : b)}>
              <strong>{b}</strong><b>{byBlock[b].length}</b><span>{num(sum(byBlock[b], (x) => benCount(x.id)))} beneficiaries</span>
            </button>
          ))}
        </div>
      )}
      <CrudTable crud={crud} />
    </>
  );
}
