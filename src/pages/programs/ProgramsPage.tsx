/* Programs module — program registry with indicator configuration. */
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { db, useDb } from '@/store/db';
import { auth, useAuth } from '@/store/auth';
import { fmtDate, fyMonths, monthLabel, moneyShort, num, sum, today } from '@/lib/util';
import { exportExcel, exportPdf, type ExportColumn } from '@/lib/export';
import { Badge, PageHead } from '@/components/ui/display';
import { Icon } from '@/components/ui/Icon';
import { Drawer, Modal, type ModalButton } from '@/components/ui/Modal';
import { confirm, openDialog } from '@/components/ui/dialogs';
import { toast } from '@/components/ui/toast';
import { ExportButton } from '@/components/ui/ExportButton';
import { FormFields, useForm, type FieldDef } from '@/components/ui/Form';
import { useChart } from '@/components/charts/ChartCard';
import { series } from '@/components/charts/chartSetup';
import type { Activity, Indicator, Program } from '@/types/models';
import './programs.css';

const can = (a: 'view' | 'create' | 'edit' | 'delete' | 'export') => auth.can('programs', a);

interface ProgramStats { bens: number; active: number; locs: number; entries: number; activities: number; funding: number; acts: Activity[] }

function stats(p: Program): ProgramStats {
  const bens = db.all('beneficiaries').filter((b) => b.program === p.id);
  const acts = db.all('activities').filter((a) => a.program === p.id);
  const countKeys = p.indicators.filter((i) => i.kind === 'count').map((i) => i.key);
  return {
    bens: bens.length, active: bens.filter((b) => b.status === 'Enrolled' || b.status === 'Re-enrolled').length,
    locs: db.all('schools').filter((s) => s.program === p.id).length,
    entries: acts.length, activities: sum(acts, (a) => sum(countKeys, (k) => a.values[k])),
    funding: sum(db.all('grants').filter((g) => g.program === p.id && g.status === 'Active'), (g) => g.amount),
    acts,
  };
}

const exportCols: ExportColumn<Program>[] = [
  { label: 'Code', value: (p) => p.id }, { label: 'Program', value: (p) => p.name }, { label: 'Full name', value: (p) => p.full }, { label: 'Lead', value: (p) => p.lead },
  { label: 'Start', value: (p) => p.start }, { label: 'End', value: (p) => p.end }, { label: 'Status', value: (p) => p.status },
  { label: 'Locations', value: (p) => stats(p).locs }, { label: 'Beneficiaries', value: (p) => stats(p).bens }, { label: 'Activities', value: (p) => stats(p).activities }, { label: 'Indicators', value: (p) => p.indicators.length },
];

interface IndicatorRow { p: string; label: string; kind: string; total: number }
const indicatorCols: ExportColumn<IndicatorRow>[] = [
  { label: 'Program', value: (r) => r.p }, { label: 'Indicator', value: (r) => r.label }, { label: 'Type', value: (r) => r.kind }, { label: 'Total to date', value: (r) => r.total },
];

function exportProgramsExcel() {
  const list = auth.programs();
  const indRows: IndicatorRow[] = list.flatMap((p) => {
    const a = stats(p).acts;
    return p.indicators.map((i) => ({ p: p.name, label: i.label, kind: i.kind, total: sum(a, (x) => x.values[i.key]) }));
  });
  // sheets have different row types — widen to unknown for the shared call
  exportExcel<unknown>('Programs', [
    { name: 'Programs', columns: exportCols as ExportColumn<unknown>[], rows: list },
    { name: 'Indicators', title: 'Program indicators', columns: indicatorCols as ExportColumn<unknown>[], rows: indRows },
  ]);
}

/* ---------------- detail drawer ---------------- */
function MonthlyChart({ p, acts }: { p: Program; acts: Activity[] }) {
  const months = fyMonths();
  const countKeys = p.indicators.filter((i) => i.kind === 'count').map((i) => i.key);
  const monthly = months.map((m) => sum(acts.filter((a) => a.date.startsWith(m)), (a) => sum(countKeys, (k) => a.values[k])));
  const { canvasRef } = useChart({ type: 'bar', data: { labels: months.map(monthLabel), datasets: [{ label: 'Activities', data: monthly, backgroundColor: series(p.slot) }] } });
  return <div className="chart-box short"><canvas ref={canvasRef} /></div>;
}

function ProgramDetail({ id, close }: { id: string; close: () => void }) {
  useDb();
  const p = db.program(id);
  if (!p) return null;
  const s = stats(p);
  const btns: ModalButton[] = [{ label: 'Close' }];
  if (can('edit')) btns.push({ label: 'Edit', cls: 'btn-primary', icon: 'edit', onClick: () => { close(); openForm(p); } });
  return (
    <Drawer title={p.name} subtitle={p.full} onClose={close} buttons={btns}>
      <div>
        <div style={{ marginBottom: 14 }}><Badge status={p.status} /> <span className="chip">{p.id}</span> <span className="chip">{p.district}</span></div>
        <p className="secondary" style={{ marginBottom: 16 }}>{p.description}</p>
        <div className="kpis" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>
          <div className="card kpi"><div className="kpi-label">Beneficiaries</div><div className="kpi-value">{num(s.bens)}</div><div className="kpi-meta">{num(s.active)} active</div></div>
          <div className="card kpi"><div className="kpi-label">Activities conducted</div><div className="kpi-value">{num(s.activities)}</div><div className="kpi-meta">{s.entries} entries · {s.locs} locations</div></div>
        </div>
        <div className="detail-section"><h3>Monthly activities (FY 2026-27)</h3><MonthlyChart p={p} acts={s.acts} /></div>
        <div className="detail-section">
          <h3>Indicators</h3>
          <table className="table compact">
            <thead><tr><th>Indicator</th><th>Type</th><th className="num">Total to date</th></tr></thead>
            <tbody>
              {p.indicators.map((i) => (
                <tr key={i.key}><td>{i.label}</td><td><span className="chip">{i.kind === 'count' ? 'Count' : 'Metric'}</span></td><td className="num">{num(sum(s.acts, (a) => a.values[i.key]))}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="detail-section">
          <h3>Team</h3>
          <dl className="dl">
            <dt>Program lead</dt><dd>{p.lead}</dd>
            <dt>Facilitators</dt><dd><div className="chips">{p.facilitators.map((f) => <span key={f} className="chip">{f}</span>)}</div></dd>
            <dt>Duration</dt><dd>{fmtDate(p.start)} – {fmtDate(p.end)}</dd>
            <dt>Location type</dt><dd>{p.locationType}</dd>
          </dl>
        </div>
      </div>
    </Drawer>
  );
}

function openDetail(p: Program) {
  openDialog((close) => <ProgramDetail id={p.id} close={close} />);
}

/* ---------------- add / edit form ---------------- */
// legacy indicators carry key/label/kind; `max` only exists on seeded ones and is kept when present
interface IndDraft { key: string; label: string; kind: Indicator['kind']; max?: number; uid: number; [extra: string]: unknown }
let uidSeq = 0;
const newInd = (): IndDraft => ({ key: '', label: '', kind: 'count', uid: ++uidSeq });

function ProgramForm({ p, close }: { p?: Program; close: () => void }) {
  const isEdit = !!p;
  const [users] = useState(() => db.all('users').filter((u) => ['super_admin', 'program_manager', 'me_officer'].includes(u.role)).map((u) => u.name));
  const [initial] = useState(() => (p ? { ...p, facilitators: p.facilitators.join(', ') } : { status: 'Active', district: 'New Delhi', locationType: 'School', start: today() }));
  const fields: FieldDef[] = [
    { type: 'section', label: 'Program' },
    { key: 'id', label: 'Program code', required: true, disabled: isEdit, placeholder: 'e.g. WASH', pattern: '^[A-Z]{2,6}$', patternMsg: '2–6 capital letters.', validate: (v) => (!isEdit && db.program(String(v)) ? 'This code is already in use.' : '') },
    { key: 'name', label: 'Short name', required: true, placeholder: 'e.g. WASH in Schools' },
    { key: 'full', label: 'Full name', required: true, span: 2 },
    { key: 'description', label: 'Description', type: 'textarea', span: 2, rows: 2 },
    { key: 'lead', label: 'Program lead', type: 'select', options: users, required: true },
    { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Planned', 'On hold', 'Closed'], required: true },
    { key: 'start', label: 'Start date', type: 'date', required: true },
    { key: 'end', label: 'End date', type: 'date', required: true, validate: (v, all) => (v && all.start && String(v) < all.start ? 'End date must be after start date.' : '') },
    { key: 'district', label: 'District', required: true },
    { key: 'locationType', label: 'Works through', type: 'radio', options: ['School', 'Community Centre'], required: true },
    { key: 'facilitators', label: 'Facilitators', span: 2, required: true, help: 'Comma-separated names, e.g. Meera Nair, Sara Thompson' },
  ];
  const [fieldDefs] = useState(() => fields);
  const form = useForm(fieldDefs, initial);

  // indicator editor
  const [inds, setInds] = useState<IndDraft[]>(() => (p ? p.indicators.map((i) => ({ ...i, uid: ++uidSeq })) : [newInd()]));
  const [indErr, setIndErr] = useState('');
  const rowsRef = useRef<HTMLDivElement>(null);
  const focusLast = useRef(false);
  useEffect(() => {
    if (!focusLast.current) return;
    focusLast.current = false;
    rowsRef.current?.lastElementChild?.querySelector('input')?.focus();
  }, [inds.length]);
  const patch = (n: number, change: Partial<IndDraft>) => setInds((cur) => cur.map((x, i) => (i === n ? { ...x, ...change } : x)));

  const save = () => {
    const okForm = form.validate();
    const clean = inds.filter((i) => i.label.trim()).map((i) => ({ ...i }));
    setIndErr(clean.length ? '' : 'Add at least one indicator.');
    if (!okForm || !clean.length) return;
    const v = form.values;
    const used = new Set<string>();
    clean.forEach((i) => {
      if (!i.key) {
        let k = i.label.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 12) || 'ind';
        let n = 1;
        while (used.has(k) || clean.some((x) => x !== i && x.key === k)) k = k.slice(0, 10) + ++n;
        i.key = k;
      }
      used.add(i.key);
      i.label = i.label.trim();
    });
    const indicators = clean.map(({ uid: _uid, ...rest }) => rest as Indicator); // eslint-disable-line @typescript-eslint/no-unused-vars
    const rec = {
      name: String(v.name), full: String(v.full), description: String(v.description || ''), lead: String(v.lead), status: String(v.status),
      start: String(v.start), end: String(v.end), district: String(v.district), locationType: String(v.locationType),
      facilitators: String(v.facilitators).split(',').map((x) => x.trim()).filter(Boolean), indicators,
    };
    if (isEdit) {
      db.update('programs', p!.id, rec, rec.name);
      toast('Program updated');
    } else {
      const usedSlots = db.all('programs').map((x) => x.slot);
      const slot = [1, 2, 3, 4, 5, 6, 7, 8].find((s) => !usedSlots.includes(s)) || 8;
      db.data.programs.push({ id: String(v.id), slot, ...rec });
      db.log('Created', 'programs', String(v.id), rec.name); // log() persists + notifies
      toast('Program created');
    }
    close();
  };

  return (
    <Modal
      title={isEdit ? `Edit ${p!.name}` : 'Add program'} subtitle="Indicators become the monthly entry fields in Field Activities." size="lg" onClose={close}
      buttons={[{ label: 'Cancel' }, { label: isEdit ? 'Save changes' : 'Create program', cls: 'btn-primary', icon: 'check', onClick: save }]}
    >
      <FormFields form={form} />
      <div className="form-grid">
        <div className="ind-editor">
          <div className="form-section" style={{ marginBottom: 12 }}>Monthly indicators</div>
          <div className="ind-head"><span>Indicator label</span><span>Type</span><span /></div>
          <div className="rows" ref={rowsRef}>
            {inds.map((i, n) => (
              <div className="ind-row" key={i.uid}>
                <input className="input input-sm" value={i.label} placeholder="e.g. Library Session" aria-label="Indicator label" onChange={(e) => patch(n, { label: e.target.value })} />
                <select className="select input-sm" aria-label="Type" value={i.kind} onChange={(e) => patch(n, { kind: e.target.value as Indicator['kind'] })}>
                  <option value="count">Count</option>
                  <option value="metric">Metric</option>
                </select>
                <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Remove" onClick={() => setInds((cur) => cur.filter((_, k) => k !== n))}><Icon name="x" /></button>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-sm" onClick={() => { focusLast.current = true; setInds((cur) => [...cur, newInd()]); }}><Icon name="plus" />Add indicator</button>
          <div className="field-error" style={{ display: 'block', marginTop: 6 }}>{indErr}</div>
        </div>
      </div>
    </Modal>
  );
}

function openForm(p?: Program) {
  openDialog((close) => <ProgramForm p={p} close={close} />);
}

async function del(p: Program) {
  const s = stats(p);
  if (s.bens || s.entries || s.locs) return toast(`${p.name} has ${s.bens} beneficiaries, ${s.locs} locations and ${s.entries} activity entries. Close the program instead of deleting.`, 'error');
  if (!(await confirm({ title: 'Delete program?', message: <><strong>{p.name}</strong> and its indicator configuration will be removed.</> }))) return;
  db.remove('programs', p.id, p.name);
  toast('Program deleted');
}

/* ---------------- page ---------------- */
function ProgramCard({ p }: { p: Program }) {
  const s = stats(p);
  const showFunding = auth.can('donors');
  return (
    <article className="card program-card">
      <div className="band" style={{ background: `var(--series-${p.slot})` }} />
      <div className="pc-head"><div><div className="code">{p.id}</div><h2>{p.name}</h2><div className="full">{p.full}</div></div><Badge status={p.status} /></div>
      <p className="desc">{p.description}</p>
      <div className="pc-stats">
        <div><b>{num(s.active)}</b><span>Active beneficiaries</span></div>
        <div><b>{num(s.locs)}</b><span>{p.locationType === 'School' ? 'Schools' : 'Centres'}</span></div>
        <div><b>{num(s.activities)}</b><span>Activities</span></div>
        <div><b>{showFunding ? moneyShort(s.funding) : p.indicators.length}</b><span>{showFunding ? 'Active funding' : 'Indicators'}</span></div>
      </div>
      <div className="pc-meta">
        <span><Icon name="user" />{p.lead}</span>
        <span><Icon name="calendar" />{fmtDate(p.start)} – {fmtDate(p.end)}</span>
        <span><Icon name="users" />{p.facilitators.length} facilitators</span>
      </div>
      <div className="pc-foot">
        <button className="btn btn-sm" onClick={() => openDetail(p)}><Icon name="eye" />View</button>
        <span className="spacer" />
        {can('edit') && <button className="btn btn-sm btn-ghost" onClick={() => openForm(p)}><Icon name="edit" />Edit</button>}
        {can('delete') && <button className="btn btn-sm btn-ghost" aria-label={`Delete ${p.name}`} onClick={() => del(p)}><Icon name="trash" /></button>}
      </div>
    </article>
  );
}

export default function ProgramsPage() {
  useDb();
  useAuth();
  const [params] = useSearchParams();
  const list = auth.programs();

  // ?id=… opens that program's detail once on mount
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const p = db.program(params.get('id'));
    if (p) openDetail(p);
  }, [params]);

  return (
    <>
      <PageHead
        title="Programs"
        sub="Each program defines its locations, facilitators and the indicators field teams report every month."
        actions={(
          <>
            {can('export') && (
              <ExportButton
                onExcel={exportProgramsExcel}
                onPdf={() => exportPdf({ title: 'Program Portfolio', subtitle: `${auth.programs().length} programs`, columns: exportCols, rows: auth.programs(), orientation: 'landscape', filename: 'Programs' })}
              />
            )}
            {can('create') && <button className="btn btn-primary" onClick={() => openForm()}><Icon name="plus" />Add Program</button>}
          </>
        )}
      />
      <div className="program-grid">
        {list.map((p) => <ProgramCard key={p.id} p={p} />)}
        {can('create') && <button className="add-card" onClick={() => openForm()}><Icon name="plus" /><span>Add a new program</span></button>}
      </div>
    </>
  );
}
