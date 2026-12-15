/* Beneficiaries module */
import { db } from '@/store/db';
import { auth } from '@/store/auth';
import { fmtDate, num, pct, today, uniq } from '@/lib/util';
import { useCrud, CrudActions, CrudStats, CrudTable } from '@/components/crud/useCrud';
import { Avatar, Badge, PageHead, ProgramChip, Who } from '@/components/ui/display';
import { FormFields, useForm, type FieldDef, type FormValues } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Modal';
import { openDialog } from '@/components/ui/dialogs';
import { toast } from '@/components/ui/toast';
import type { Column } from '@/components/ui/DataTable';
import type { ExportColumn } from '@/lib/export';
import type { Beneficiary } from '@/types/models';
import { AGP, AgpRegistrationDetail, agpDefaults, agpFields, agpToRecord, agpValidate } from './agpRegistration';
import { Icon } from '@/components/ui/Icon';
import './beneficiaries.css';

const STATUSES = ['Enrolled', 'Re-enrolled', 'Dropout', 'Migrated', 'Passed Out'];
const masters = () => db.data.masters;
const programOptions = () => auth.programs().map((p) => ({ value: p.id, label: p.name }));
const locationOptions = (pid?: string) => db.all('schools').filter((s) => (!pid || s.program === pid) && auth.inScope(s)).map((s) => ({ value: s.id, label: s.name }));

// AGP girls register with the AGP registry layout (agpRegistration.tsx); other programs use the generic form
const fields = (v: FormValues, existing?: Beneficiary): FieldDef[] => (v.program === AGP ? agpFields(v, existing) : genericFields(v));

const genericFields = (v: FormValues): FieldDef[] => {
  const dropOrMig = v.status === 'Dropout' || v.status === 'Migrated';
  return [
    { type: 'section', label: 'Profile' },
    { key: 'name', label: 'Full name', required: true, placeholder: 'e.g. Riya Sharma' },
    { key: 'gender', label: 'Gender', type: 'radio', options: ['Female', 'Male', 'Other'], required: true },
    { key: 'age', label: 'Age', type: 'number', min: 5, max: 25, required: true },
    { key: 'community', label: 'Community', type: 'select', options: masters().communities },
    { type: 'section', label: 'Program & enrolment' },
    { key: 'program', label: 'Program', type: 'select', options: programOptions(), required: true, rerender: true, onChange: (vals) => { vals.location = ''; if (vals.program === AGP) Object.assign(vals, { ...agpDefaults(), ...vals, location: '' }); } },
    { key: 'location', label: 'School / Centre', type: 'select', options: () => locationOptions(v.program), required: true, placeholder: v.program ? 'Select…' : 'Select a program first', disabled: !v.program },
    { key: 'grade', label: 'Grade / Class', type: 'select', options: masters().grades, required: true },
    { key: 'status', label: 'Status', type: 'select', options: STATUSES, required: true, rerender: true },
    { key: 'enrolledOn', label: 'Enrolment date', type: 'date', required: true, max: today() },
    ...(dropOrMig ? [{ key: 'remarks', label: 'Reason / remarks', type: 'textarea', span: 2, required: true, placeholder: 'Why did the student drop out or migrate? Any follow-up planned?' } as FieldDef] : []),
    { type: 'section', label: 'Family & contact' },
    { key: 'father', label: "Father's name" },
    { key: 'mother', label: "Mother's name" },
    { key: 'mobile', label: 'Mobile number', type: 'tel', pattern: '^[6-9]\\d{9}$', patternMsg: 'Enter a 10-digit Indian mobile number.', maxlength: 10 },
    { key: 'aadhaarLast4', label: 'Aadhaar (last 4 digits)', pattern: '^\\d{4}$', patternMsg: 'Enter exactly 4 digits.', maxlength: 4, help: 'Only the last 4 digits are stored.' },
    ...(!dropOrMig ? [{ key: 'remarks', label: 'Remarks', type: 'textarea', span: 2 } as FieldDef] : []),
  ];
};

const columns: Column<Beneficiary>[] = [
  { key: 'name', label: 'Beneficiary', render: (r) => <Who name={r.name} sub={<>{r.rollCode || r.id} · {r.gender}{r.age ? `, ${r.age} yrs` : ''}{r.sample && <span className="agp-sample">sample</span>}</>} /> },
  { key: 'program', label: 'Program', render: (r) => <ProgramChip id={r.program} />, value: (r) => db.program(r.program)?.name },
  { key: 'location', label: 'School / Centre', value: (r) => db.locationName(r.location) },
  { key: 'grade', label: 'Grade', render: (r) => <span style={{ whiteSpace: 'nowrap' }}>{r.grade || '—'}</span> },
  { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
  { key: 'father', label: 'Parent / Guardian', render: (r) => <span className="ben-contact"><span>{r.father || '—'}</span><span className="cell-sub">{r.mobile || 'No mobile'}</span></span>, value: (r) => r.father },
  { key: 'enrolledOn', label: 'Enrolled', render: (r) => fmtDate(r.enrolledOn) },
];

const exportColumns: ExportColumn<Beneficiary>[] = [
  { label: 'ID', value: (r) => r.id }, { label: 'Roll Code', value: (r) => r.rollCode }, { label: 'Name', value: (r) => r.name }, { label: 'Gender', value: (r) => r.gender }, { label: 'Age', value: (r) => r.age },
  { label: 'Program', value: (r) => db.program(r.program)?.name }, { label: 'School / Centre', value: (r) => db.locationName(r.location) },
  { label: 'Block', value: (r) => db.location(r.location)?.block }, { label: 'Grade', value: (r) => r.grade }, { label: 'Status', value: (r) => r.status },
  { label: 'Community', value: (r) => r.community }, { label: "Father's Name", value: (r) => r.father }, { label: "Mother's Name", value: (r) => r.mother },
  { label: 'Mobile No.', value: (r) => r.mobile }, { label: 'Enrolled On', value: (r) => r.enrolledOn }, { label: 'Remarks', value: (r) => r.remarks },
  // AGP registration fields (blank for other programs)
  { label: 'Panchayat', value: (r) => r.panchayat }, { label: 'District', value: (r) => r.district }, { label: 'School / College', value: (r) => r.school },
  { label: 'DOB', value: (r) => r.dob }, { label: 'Class Upgraded', value: (r) => r.gradeUpgraded }, { label: 'TC', value: (r) => r.tc },
  { label: 'Drop-Out Status', value: (r) => r.dropoutStatus },
  { label: 'Registered By', value: (r) => r.registeredBy }, { label: 'Registered On', value: (r) => r.registeredOn }, { label: 'Sample Record', value: (r) => (r.sample ? 'Yes' : '') },
];

function BeneficiaryDetail({ r }: { r: Beneficiary }) {
  const loc = db.location(r.location);
  const sameLoc = db.all('beneficiaries').filter((b) => b.location === r.location && b.id !== r.id).length;
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
        <Avatar name={r.name} size={52} />
        <div><strong style={{ fontSize: 16 }}>{r.name}</strong><div style={{ marginTop: 4 }}><Badge status={r.status} /> <ProgramChip id={r.program} />{r.sample && <span className="agp-sample">sample</span>}</div></div>
      </div>
      <div className="detail-section">
        <h3>Profile</h3>
        <dl className="dl">
          <dt>Gender / Age</dt><dd>{r.gender}{r.age ? `, ${r.age} years` : ' · age not recorded'}</dd><dt>Community</dt><dd>{r.community || '—'}</dd>
          <dt>Grade</dt><dd>{r.grade}</dd><dt>Enrolled on</dt><dd>{fmtDate(r.enrolledOn)}</dd>
          <dt>Aadhaar</dt><dd>{r.aadhaarLast4 ? `XXXX-XXXX-${r.aadhaarLast4}` : '—'}</dd>
        </dl>
      </div>
      {r.program === AGP ? (
        <div className="detail-section">
          <h3>Centre</h3>
          <dl className="dl">
            <dt>Centre</dt><dd>{loc ? `${loc.name}${loc.code ? ` (${loc.code})` : ''}` : '—'}</dd>
            <dt>Community facilitator</dt><dd>{loc?.facilitator || loc?.head || '—'}</dd>
            <dt>Peer leaders</dt><dd>{loc?.peerLeaders?.join(', ') || '—'}</dd>
            <dt>Other girls at this centre</dt><dd>{sameLoc}</dd>
          </dl>
        </div>
      ) : (
        <div className="detail-section">
          <h3>School / Centre</h3>
          <dl className="dl">
            <dt>Name</dt><dd>{loc?.name || '—'}</dd><dt>Type</dt><dd>{loc?.type || '—'}</dd><dt>Block</dt><dd>{loc?.block || '—'}, {loc?.district || ''}</dd>
            <dt>Head / Coordinator</dt><dd>{loc?.head || '—'}</dd><dt>Other students here</dt><dd>{sameLoc}</dd>
          </dl>
        </div>
      )}
      <div className="detail-section">
        <h3>Family</h3>
        <dl className="dl">
          <dt>Father</dt><dd>{r.father || '—'}</dd><dt>Mother</dt><dd>{r.mother || '—'}</dd>
          <dt>Mobile</dt><dd>{r.mobile ? <a href={`tel:${r.mobile}`}>{r.mobile}</a> : '—'}</dd>
        </dl>
      </div>
      {r.program === AGP && <AgpRegistrationDetail r={r} />}
      {r.remarks && <div className="detail-section"><h3>Remarks</h3><div className="quote">{r.remarks}</div></div>}
    </>
  );
}

const bulkFields: FieldDef[] = [
  { key: 'status', label: 'New status', type: 'select', options: STATUSES, required: true, span: 2 },
  { key: 'remarks', label: 'Remarks (optional)', type: 'textarea', span: 2 },
];

function BulkStatusDialog({ ids, close, onDone }: { ids: string[]; close: () => void; onDone: () => void }) {
  const form = useForm(bulkFields);
  const apply = () => {
    if (!form.validate()) return;
    const { status, remarks } = form.values as { status: string; remarks?: string };
    ids.forEach((id) => { const r = db.get('beneficiaries', id); if (!r) return; r.status = status; if (remarks) r.remarks = remarks; });
    db.log('Updated', 'beneficiaries', `${ids.length} records`, `Bulk status → ${status}`);
    close(); onDone(); toast(`${ids.length} beneficiaries updated`);
  };
  return (
    <Modal title={`Change status of ${ids.length} beneficiaries`} size="sm" onClose={close} buttons={[{ label: 'Cancel' }, { label: 'Apply', cls: 'btn-primary', onClick: apply }]}>
      <FormFields form={form} />
    </Modal>
  );
}

export default function BeneficiariesPage() {
  const canEdit = auth.can('beneficiaries', 'edit');
  const canRegisterAgp = auth.can('beneficiaries', 'create') && auth.programIds().includes(AGP);
  const crud = useCrud<Beneficiary>({
    module: 'beneficiaries', collection: 'beneficiaries', entity: 'Beneficiary', entityPlural: 'Beneficiaries', idPrefix: 'BEN',
    addLabel: auth.programIds().length === 1 && auth.programIds()[0] === AGP ? 'Register AGP student' : undefined,
    columns, exportColumns, fields, formSize: 'lg', exportName: 'Beneficiary Register', dateFilter: { key: 'enrolledOn', label: 'Enrolled' }, pdfTitle: 'Beneficiary Register',
    defaultSort: { key: 'enrolledOn', dir: 'desc' },
    searchKeys: (r) => `${r.id} ${r.rollCode || ""} ${r.name} ${r.father} ${r.mother} ${r.mobile} ${db.locationName(r.location)}`,
    urlFilters: ['status', 'program', 'location'],
    filters: [
      { key: 'program', label: 'Program', options: programOptions() },
      { key: 'status', label: 'Status', options: STATUSES },
      { key: 'location', label: 'Centre', options: locationOptions() },
      { key: 'grade', label: 'Grade', options: masters().grades },
      { key: 'gender', label: 'Gender', options: ['Female', 'Male'] },
    ],
    defaults: () => (auth.programIds().length === 1 && auth.programIds()[0] === AGP
      ? agpDefaults()
      : { gender: 'Female', status: 'Enrolled', enrolledOn: today(), program: auth.programIds().length === 1 ? auth.programIds()[0] : '' }),
    formLabels: (v, isEdit) => (v.program === AGP
      ? { title: isEdit ? 'Edit AGP student' : 'Register AGP student', submit: isEdit ? 'Save changes' : 'Register student' }
      : null),
    toRecord: (v, existing) => (v.program === AGP ? agpToRecord(v, existing) : ({ ...v, name: String(v.name).trim().replace(/\s+/g, ' ') }) as Partial<Beneficiary>),
    validate: (v, existing) => {
      const agpErr = v.program === AGP ? agpValidate(v) : null;
      if (agpErr) return agpErr;
      const dup = db.all('beneficiaries').find((b) => b.id !== existing?.id && b.name.toLowerCase() === String(v.name).trim().toLowerCase() && b.location === v.location && (b.father || '') === (v.father || ''));
      return dup ? { key: 'name', msg: `Possible duplicate of ${dup.id} at the same centre with the same father's name.` } : null;
    },
    stats: (rows) => {
      const active = rows.filter((r) => r.status === 'Enrolled' || r.status === 'Re-enrolled').length;
      const drop = rows.filter((r) => r.status === 'Dropout').length;
      const re = rows.filter((r) => r.status === 'Re-enrolled').length;
      return [
        { label: 'Registered', value: num(rows.length), meta: `${uniq(rows.map((r) => r.location)).length} schools & centres`, icon: 'beneficiaries' },
        { label: 'Currently active', value: num(active), meta: `${pct(active, rows.length)} of registered`, icon: 'checkCircle' },
        { label: 'Dropouts', value: num(drop), meta: `Dropout rate ${pct(drop, rows.length)}`, icon: 'alert' },
        { label: 'Re-enrolled', value: num(re), meta: `${pct(re, re + drop)} of dropouts brought back`, icon: 'refresh' },
      ];
    },
    detail: (r) => <BeneficiaryDetail r={r} />,
    rowActionsExtra: (r) => (canEdit && r.status === 'Dropout' ? [{
      icon: 'refresh', title: 'Mark re-enrolled',
      onClick: (row) => {
        db.update('beneficiaries', row.id, { status: 'Re-enrolled', remarks: (row.remarks ? row.remarks + ' · ' : '') + `Re-enrolled ${fmtDate(today())}` }, row.name, 'Re-enrolled');
        toast(`${row.name} marked as re-enrolled`);
      },
    }] : []),
    bulkActions: canEdit ? [{ label: 'Change status', icon: 'edit', onClick: (ids) => openDialog((close) => <BulkStatusDialog ids={ids} close={close} onDone={() => crud.table.clearSel()} />) }] : [],
    import: {
      columns: [{ key: 'name', label: 'Student Name' }, { key: 'gender', label: 'Gender' }, { key: 'age', label: 'Age' }, { key: 'program', label: 'Program Code' }, { key: 'location', label: 'Village / Centre' }, { key: 'grade', label: 'Grade' }, { key: 'status', label: 'Status' }, { key: 'father', label: "Father's Name" }, { key: 'mother', label: "Mother's Name" }, { key: 'mobile', label: 'Mobile No.' }],
      sample: {},
      map: (o) => {
        if (!o.name) return { error: 'Student Name is empty' };
        const program = (o.program || '').toUpperCase();
        if (!auth.programIds().includes(program)) return { error: `Unknown or not permitted program "${o.program}" (use ${auth.programIds().join('/')})` };
        const loc = db.all('schools').find((s) => s.program === program && s.name.toLowerCase() === String(o.location).toLowerCase());
        if (!loc) return { error: `Centre "${o.location}" not found in ${program}` };
        const status = STATUSES.find((s) => s.toLowerCase() === String(o.status || 'Enrolled').toLowerCase());
        if (!status) return { error: `Invalid status "${o.status}"` };
        const grade = masters().grades.find((g) => g.toLowerCase() === String(o.grade).toLowerCase()) || o.grade || '';
        return { record: { name: o.name, gender: /^m/i.test(o.gender) ? 'Male' : 'Female', age: Number(o.age) || '', program, location: loc.id, grade, status, father: o.father, mother: o.mother, mobile: String(o.mobile || '').replace(/\D/g, '').slice(-10), aadhaarLast4: '', community: '', enrolledOn: today(), remarks: 'Imported' } };
      },
    },
  });

  // status distribution strip — for the current search & filters; click a status to filter
  const rows = crud.table.filtered;
  const total = rows.length || 1;
  const counts = STATUSES.map((s, i) => ({ s, n: rows.filter((r) => r.status === s).length, c: `var(--series-${i + 1})` }));
  const active = crud.table.f.status;

  return (
    <>
      <PageHead title="Beneficiaries" sub="Girls and students registered across programs — enrolment, dropout and re-enrolment status." actions={
        <CrudActions crud={crud}>
          {canRegisterAgp && auth.programIds().length > 1 && (
            <button className="btn" onClick={() => crud.openForm(undefined, agpDefaults())}><Icon name="plus" />Register AGP student</button>
          )}
        </CrudActions>
      } />
      <CrudStats crud={crud} />
      <div className="status-strip card">
        <div className="head"><strong>Status distribution</strong><span className="muted" style={{ fontSize: 12.5 }}>for current search &amp; filters · click a status to filter</span></div>
        <div className="bar" role="img" aria-label="Status distribution">
          {counts.filter((x) => x.n).map((x) => <span key={x.s} style={{ width: `${(x.n / total) * 100}%`, background: x.c }} title={`${x.s}: ${x.n}`} />)}
        </div>
        <div className="legend">
          {counts.map((x) => (
            <button key={x.s} className={active === x.s ? 'on' : ''} onClick={() => crud.table.setFilter('status', active === x.s ? '' : x.s)}>
              <i style={{ background: x.c }} />{x.s} <b>{num(x.n)}</b> <span className="muted">{pct(x.n, rows.length)}</span>
            </button>
          ))}
        </div>
      </div>
      <CrudTable crud={crud} />
    </>
  );
}
