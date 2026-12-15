/* Session Reflections module */
import { db } from '@/store/db';
import { auth } from '@/store/auth';
import { fmtDate, num, pct, sum, today, uniq } from '@/lib/util';
import { useCrud, CrudActions, CrudStats, CrudTable } from '@/components/crud/useCrud';
import { Badge, PageHead, ProgramChip } from '@/components/ui/display';
import { toast } from '@/components/ui/toast';
import type { Column } from '@/components/ui/DataTable';
import type { FieldDef, FormValues } from '@/components/ui/Form';
import type { ExportColumn } from '@/lib/export';
import type { Reflection } from '@/types/models';
import './reflections.css';

const YN = ['Yes', 'No'];
const RAMP = ['#cde2fb', '#9ec5f4', '#6da7ec', '#3987e5', '#256abf', '#184f95'];
const masters = () => db.data.masters;
const programOptions = () => auth.programs().map((p) => ({ value: p.id, label: p.name }));
const locationOptions = (pid?: string) => db.all('schools').filter((s) => (!pid || s.program === pid) && auth.inScope(s)).map((s) => ({ value: s.id, label: s.name }));
const myName = () => auth.user()?.name ?? '';

const fields = (v: FormValues): FieldDef[] => {
  const p = db.program(v.program);
  const isAgp = v.program === 'AGP';
  return [
    { type: 'section', label: 'Session' },
    { key: 'date', label: 'Session date', type: 'date', required: true, max: today() },
    { key: 'program', label: 'Program', type: 'select', options: programOptions(), required: true, rerender: true, onChange: (vals) => { vals.location = ''; } },
    { key: 'location', label: isAgp ? 'Village / Centre' : 'School', type: 'select', options: () => locationOptions(v.program), required: true, disabled: !p },
    { key: 'facilitator', label: 'Facilitator', type: 'select', options: p ? p.facilitators : [], required: true, disabled: !p },
    { key: 'agenda', label: 'Agenda', type: 'select', options: masters().agendas, required: true },
    { key: 'activity', label: 'Activity conducted', type: 'select', options: masters().activityTypes, required: true },
    { type: 'section', label: 'Attendance' },
    { key: 'students', label: 'No. of students present', type: 'number', min: 0, max: 500, required: true },
    { key: 'grades', label: 'Classes covered', placeholder: 'e.g. Class 3–5' },
    { key: 'hmPresent', label: isAgp ? 'Group leader present?' : 'Head teacher present?', type: 'radio', options: YN, required: true },
    { key: 'nodalPresent', label: isAgp ? 'Coordinator present?' : 'Class teacher present?', type: 'radio', options: YN, required: true },
    { type: 'section', label: isAgp ? 'Community centre' : v.program === 'DIG' ? 'Computer lab' : 'Library' },
    { key: 'condition', label: isAgp ? 'Centre condition' : v.program === 'DIG' ? 'Lab condition' : 'Library condition', type: 'radio', options: masters().conditions, required: true },
    { key: 'booksArranged', label: 'Materials well organised?', type: 'radio', options: ['Yes', 'Partial', 'No'] },
    { key: 'lendingActive', label: isAgp ? 'Home visits done?' : 'Resources in regular use?', type: 'radio', options: YN },
    { key: 'followUp', label: 'Needs follow-up?', type: 'radio', options: YN },
    { type: 'section', label: 'Reflection' },
    { key: 'happened', label: 'What happened in the session', type: 'textarea', span: 2, required: true, rows: 3 },
    { key: 'quote', label: isAgp ? 'Community leader feedback' : 'Head teacher feedback', type: 'textarea', span: 2, rows: 2 },
  ];
};

const columns: Column<Reflection>[] = [
  { key: 'date', label: 'Date', render: (r) => <><strong>{fmtDate(r.date)}</strong><span className="cell-sub">{r.id}</span></> },
  { key: 'program', label: 'Program', render: (r) => <ProgramChip id={r.program} />, value: (r) => db.program(r.program)?.name },
  { key: 'location', label: 'School / Centre', value: (r) => db.locationName(r.location), render: (r) => <>{db.locationName(r.location)}<span className="cell-sub">{r.facilitator}</span></> },
  { key: 'agenda', label: 'Agenda', render: (r) => <>{r.agenda}<span className="cell-sub">{r.activity}</span></> },
  { key: 'students', label: 'Students', align: 'num', value: (r) => Number(r.students) || 0 },
  { key: 'condition', label: 'Condition', render: (r) => <Badge status={r.condition} /> },
  { key: 'happened', label: 'What happened', sortable: false, render: (r) => <div className="snippet" title={r.happened}>{r.happened}</div> },
  { key: 'followUp', label: 'Follow-up', render: (r) => (r.followUp === 'Yes' ? <span className="badge warn">Needed</span> : <span className="muted">—</span>) },
];

const exportColumns: ExportColumn<Reflection>[] = [
  { label: 'ID', value: (r) => r.id }, { label: 'Date', value: (r) => r.date }, { label: 'Program', value: (r) => db.program(r.program)?.name }, { label: 'School / Centre', value: (r) => db.locationName(r.location) },
  { label: 'Facilitator', value: (r) => r.facilitator }, { label: 'Agenda', value: (r) => r.agenda }, { label: 'Activity Conducted', value: (r) => r.activity },
  { label: 'Group Leader / Head Teacher Present', value: (r) => r.hmPresent }, { label: 'Coordinator / Class Teacher Present', value: (r) => r.nodalPresent }, { label: 'Students Present', value: (r) => r.students },
  { label: 'Classes Covered', value: (r) => r.grades }, { label: 'Condition', value: (r) => r.condition }, { label: 'Materials Organised', value: (r) => r.booksArranged },
  { label: 'Resources in Use', value: (r) => r.lendingActive }, { label: 'What Happened', value: (r) => r.happened }, { label: 'Feedback', value: (r) => r.quote }, { label: 'Follow-up', value: (r) => r.followUp },
];
const PDF_LABELS = ['Date', 'Program', 'School / Centre', 'Facilitator', 'Agenda', 'Students Present', 'Condition', 'What Happened'];
const pdfColumns = exportColumns.filter((c) => PDF_LABELS.includes(c.label));

function ReflectionDetail({ r }: { r: Reflection }) {
  return (
    <>
      <div style={{ marginBottom: 14 }}><ProgramChip id={r.program} /> <Badge status={r.condition} /> {r.followUp === 'Yes' && <span className="badge warn">Follow-up needed</span>}</div>
      <dl className="dl">
        <dt>Date</dt><dd>{fmtDate(r.date)}</dd><dt>{r.program === 'AGP' ? 'Village / Centre' : 'School / Centre'}</dt><dd>{db.locationName(r.location)}</dd><dt>Facilitator</dt><dd>{r.facilitator}</dd>
        <dt>Agenda</dt><dd>{r.agenda}</dd><dt>Activity</dt><dd>{r.activity}</dd><dt>{r.program === 'AGP' ? 'Girls present' : 'Students present'}</dt><dd>{r.students} · {r.grades || ''}</dd>
        <dt>{r.program === 'AGP' ? 'Group leader present' : 'Head teacher present'}</dt><dd>{r.hmPresent}</dd><dt>{r.program === 'AGP' ? 'Coordinator present' : 'Class teacher present'}</dt><dd>{r.nodalPresent}</dd>
        <dt>Materials organised</dt><dd>{r.booksArranged || '—'}</dd><dt>Resources in use</dt><dd>{r.lendingActive || '—'}</dd>
      </dl>
      <div className="detail-section"><h3>What happened</h3><p>{r.happened}</p></div>
      {r.quote && <div className="detail-section"><h3>Feedback</h3><div className="quote">“{r.quote}”</div></div>}
    </>
  );
}

/** Condition matrix — program × condition, shaded by share (one-hue sequential ramp). */
function ConditionMatrix({ rows }: { rows: Reflection[] }) {
  const conditions = masters().conditions;
  return (
    <>
      <div className="card-head"><div><h2>Facility condition by program</h2><div className="sub">Share of sessions per rating · current filters</div></div></div>
      <div className="card-body">
        <div className="cond-grid">
          <span />
          {conditions.map((c) => <span key={c} className="h">{c}</span>)}
          {auth.programs().map((p) => {
            const pr = rows.filter((r) => r.program === p.id);
            return [
              <span key={`${p.id}-l`} className="rl">{p.name}</span>,
              ...conditions.map((c) => {
                const n = pr.filter((r) => r.condition === c).length;
                const share = pr.length ? n / pr.length : 0;
                const step = Math.min(RAMP.length - 1, Math.floor(share * RAMP.length * 1.4));
                return (
                  <span key={`${p.id}-${c}`} className="c" style={{ background: n ? RAMP[step] : 'var(--surface-3)', color: step >= 3 ? '#fff' : '#0d366b' }} title={`${p.name} · ${c}: ${n} sessions (${Math.round(share * 100)}%)`}>
                    {n ? `${Math.round(share * 100)}%` : <span className="muted">–</span>}
                  </span>
                );
              }),
            ];
          })}
        </div>
      </div>
    </>
  );
}

function Voices({ rows }: { rows: Reflection[] }) {
  const list = rows.filter((r) => r.quote).slice(0, 6);
  return (
    <>
      <div className="card-head"><div><h2>Voices from the field</h2><div className="sub">Latest feedback from parents, community leaders and teachers</div></div></div>
      <div className="card-body">
        <div className="voices">
          {list.length ? list.map((r) => (
            <div key={r.id} className="voice"><div className="quote">“{r.quote}”</div><small>{db.locationName(r.location)} · {r.facilitator} · {fmtDate(r.date)}</small></div>
          )) : <p className="muted">No quotes for the current filters.</p>}
        </div>
      </div>
    </>
  );
}

export default function ReflectionsPage() {
  const crud = useCrud<Reflection>({
    module: 'reflections', collection: 'reflections', entity: 'Reflection', entityPlural: 'Reflections', idPrefix: 'REF',
    columns, exportColumns, pdfColumns, fields, formSize: 'lg', exportName: 'Session Reflections', dateFilter: { key: 'date', label: 'Date' },
    titleOf: (r) => `${db.locationName(r.location)} · ${fmtDate(r.date)}`, defaultSort: { key: 'date', dir: 'desc' },
    searchPlaceholder: 'Search notes, quotes, schools…',
    searchKeys: (r) => `${r.id} ${db.locationName(r.location)} ${r.facilitator} ${r.happened} ${r.quote} ${r.agenda}`,
    urlFilters: ['program', 'followUp', 'condition'],
    filters: [
      { key: 'program', label: 'Program', options: programOptions() },
      { key: 'agenda', label: 'Agenda', options: masters().agendas },
      { key: 'condition', label: 'Condition', options: masters().conditions },
      { key: 'followUp', label: 'Follow-up', options: YN },
    ],
    defaults: () => {
      const pid = auth.programIds().length === 1 ? auth.programIds()[0] : '';
      const p = db.program(pid);
      return { date: today(), program: pid, facilitator: p && p.facilitators.includes(myName()) ? myName() : '', hmPresent: 'Yes', nodalPresent: 'Yes', condition: 'Good', booksArranged: 'Yes', lendingActive: 'Yes', followUp: 'No' };
    },
    stats: (rows) => {
      const avg = rows.length ? Math.round(sum(rows, (r) => r.students) / rows.length) : 0;
      return [
        { label: 'Sessions logged', value: num(rows.length), meta: `${uniq(rows.map((r) => r.location)).length} locations visited`, icon: 'reflections' },
        { label: 'Avg. attendance', value: num(avg), meta: `${num(sum(rows, (r) => r.students))} student-sessions`, icon: 'users' },
        { label: rows.length && rows.every((r) => r.program === 'AGP') ? 'Group leader present' : 'Head teacher present', value: pct(rows.filter((r) => r.hmPresent === 'Yes').length, rows.length), meta: 'of sessions', icon: 'user' },
        { label: 'Good or better', value: pct(rows.filter((r) => r.condition === 'Good' || r.condition === 'Excellent').length, rows.length), meta: `${rows.filter((r) => r.followUp === 'Yes').length} flagged for follow-up`, icon: 'checkCircle' },
      ];
    },
    rowActionsExtra: (r) => (auth.can('reflections', 'edit') && r.followUp === 'Yes' ? [{
      icon: 'check', title: 'Mark follow-up done',
      onClick: (row) => { db.update('reflections', row.id, { followUp: 'No' }, 'Follow-up closed'); toast('Follow-up closed'); },
    }] : []),
    detail: (r) => <ReflectionDetail r={r} />,
  });

  const rows = crud.table.filtered;
  return (
    <>
      <PageHead title="Session Reflections" sub="Qualitative log of every centre / school visit — attendance, centre condition and feedback from the community." actions={<CrudActions crud={crud} />} />
      <CrudStats crud={crud} />
      <div className="grid grid-12" style={{ marginBottom: 16 }}>
        <div className="card span-7"><ConditionMatrix rows={rows} /></div>
        <div className="card span-5"><Voices rows={rows} /></div>
      </div>
      <CrudTable crud={crud} />
    </>
  );
}
