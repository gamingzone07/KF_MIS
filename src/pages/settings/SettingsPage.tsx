/* Settings module — organisation profile, master lists, preferences, data & backup. */
import { useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { db, useDb } from '@/store/db';
import { auth, useAuth } from '@/store/auth';
import { THEMES, theme, useTheme } from '@/store/theme';
import { MONTHS_FULL, num, today, uniq } from '@/lib/util';
import { download, exportExcel, type ExportColumn } from '@/lib/export';
import { PageHead } from '@/components/ui/display';
import { Icon } from '@/components/ui/Icon';
import { confirm } from '@/components/ui/dialogs';
import { toast } from '@/components/ui/toast';
import { FormFields, useForm, type FieldDef } from '@/components/ui/Form';
import type { DB } from '@/types/models';
import './settings.css';

type Tab = 'org' | 'masters' | 'prefs' | 'data';
const TABS: { id: Tab; label: string }[] = [
  { id: 'org', label: 'Organisation' }, { id: 'masters', label: 'Master lists' }, { id: 'prefs', label: 'Preferences' }, { id: 'data', label: 'Data & backup' },
];

/* ---------- organisation ---------- */
function OrgPanel({ canEdit, onReset }: { canEdit: boolean; onReset: () => void }) {
  const d = !canEdit;
  const fields: FieldDef[] = [
    { type: 'section', label: 'Identity' },
    { key: 'name', label: 'Organisation name', required: true, disabled: d },
    { key: 'short', label: 'Short name / initials', required: true, maxlength: 4, disabled: d, help: 'Shown in the logo mark.' },
    { key: 'tagline', label: 'Focus area / tagline', span: 2, disabled: d },
    { type: 'section', label: 'Registration & compliance' },
    { key: 'regNo', label: 'Registration no.', disabled: d },
    { key: 'pan', label: 'PAN', pattern: '^[A-Z]{5}[0-9]{4}[A-Z]$', patternMsg: 'Format: AAAAA9999A', disabled: d },
    { key: 'reg12A', label: '12A registered', type: 'radio', options: ['Yes', 'No', 'Applied'], disabled: d },
    { key: 'reg80G', label: '80G registered', type: 'radio', options: ['Yes', 'No', 'Applied'], disabled: d },
    { key: 'fcra', label: 'FCRA', type: 'radio', options: ['Yes', 'No', 'Applied'], disabled: d },
    { key: 'fyStart', label: 'Financial year starts', type: 'select', options: MONTHS_FULL, disabled: d },
    { type: 'section', label: 'Contact' },
    { key: 'address', label: 'Address', span: 2, disabled: d },
    { key: 'email', label: 'Email', type: 'email', disabled: d },
    { key: 'phone', label: 'Phone', disabled: d },
    { key: 'website', label: 'Website', span: 2, disabled: d },
  ];
  const form = useForm(fields, { ...db.data.org });
  const save = () => {
    if (!form.validate()) return;
    Object.assign(db.data.org, form.values);
    db.save();
    db.log('Updated', 'settings', '—', 'Organisation profile');
    toast('Organisation profile saved');
  };
  return (
    <>
      <div className="card-body"><FormFields form={form} /></div>
      {canEdit && (
        <div className="settings-foot">
          <button className="btn" onClick={onReset}>Reset</button>
          <button className="btn btn-primary" onClick={save}><Icon name="save" />Save organisation profile</button>
        </div>
      )}
    </>
  );
}

/* ---------- master lists ---------- */
const MASTER_LABELS: Record<string, [string, string]> = {
  blocks: ['Blocks', 'Used for schools & centres'], agendas: ['Session agendas', 'Session Reflections → Agenda'], activityTypes: ['Activity types', 'Session Reflections → Activity conducted'],
  grades: ['Grades / classes', 'Beneficiaries → Grade'], conditions: ['Facility condition scale', 'Reflections → Condition (ordered)'], communities: ['Communities', 'Beneficiaries → Community'], donorTypes: ['Donor types', 'Donors → Type'],
};

function MasterCard({ k, canEdit }: { k: string; canEdit: boolean }) {
  const [label, used] = MASTER_LABELS[k];
  const list = db.data.masters[k] || [];
  const [val, setVal] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const v = val.trim();
    if (!v) return;
    if (list.some((x) => x.toLowerCase() === v.toLowerCase())) return toast('That value already exists.', 'error');
    db.data.masters[k] = [...list, v];
    db.log('Updated', 'settings', '—', `${label}: added "${v}"`);
    setVal('');
    inputRef.current?.focus();
  };
  const remove = async (i: number) => {
    const v = list[i];
    if (!(await confirm({ title: 'Remove value?', message: `“${v}” will no longer be offered in ${used}. Existing records keep their value.`, confirmLabel: 'Remove' }))) return;
    const cur = db.data.masters[k];
    const idx = cur.indexOf(v);
    if (idx < 0) return;
    cur.splice(idx, 1);
    db.log('Updated', 'settings', '—', `${label}: removed "${v}"`);
  };

  return (
    <div className="card master-card" data-k={k}>
      <div className="card-head"><div><h2>{label}</h2><div className="sub">{used} · {list.length} values</div></div></div>
      <div className="card-body">
        <div className="master-items">
          {list.map((v, i) => (
            <span key={`${v}-${i}`} className="chip">{v}{canEdit && <button aria-label={`Remove ${v}`} onClick={() => remove(i)}><Icon name="x" /></button>}</span>
          ))}
        </div>
        {canEdit && (
          <form className="master-add" onSubmit={add}>
            <input ref={inputRef} className="input" placeholder="Add value…" aria-label={`New ${label} value`} value={val} onChange={(e) => setVal(e.target.value)} />
            <button className="btn btn-sm" type="submit"><Icon name="plus" />Add</button>
          </form>
        )}
      </div>
    </div>
  );
}

/* ---------- preferences (per browser) ---------- */
function PrefsPanel() {
  const cur = useTheme();
  const pick = (id: typeof cur) => { theme.set(id); toast(`${THEMES.find((x) => x.id === id)?.label} theme applied`); };
  const prefSaved = () => toast('Preference saved');
  return (
    <div className="card-body">
      <div className="pref-row" style={{ alignItems: 'flex-start' }}>
        <div><strong>Theme</strong><p>Pick how the CRM looks in this browser.</p></div>
        <div className="theme-cards" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => (
            <button key={t.id} className={`theme-card ${cur === t.id ? 'on' : ''}`} role="radio" aria-checked={cur === t.id} onClick={() => pick(t.id)}>
              <span className={`swatch sw-${t.id}`}><i /><i /><i /></span><strong>{t.label}</strong><small>{t.hint}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="pref-row"><div><strong>Language</strong><p>Interface language (Hindi coming soon).</p></div><select className="select" disabled><option>English</option><option>हिन्दी</option></select></div>
      <div className="pref-row"><div><strong>Email notifications</strong><p>Daily digest of entries awaiting your verification.</p></div><label className="check"><span className="switch"><input type="checkbox" defaultChecked onChange={prefSaved} /><span /></span></label></div>
      <div className="pref-row"><div><strong>Donor report reminders</strong><p>Remind 14 days before a grant report is due.</p></div><label className="check"><span className="switch"><input type="checkbox" defaultChecked onChange={prefSaved} /><span /></span></label></div>
    </div>
  );
}

/* ---------- data & backup ---------- */
function DataPanel({ canEdit, afterReplace }: { canEdit: boolean; afterReplace: () => void }) {
  const d = db.data;
  const counts: [string, unknown[]][] = [['Programs', d.programs], ['Schools & centres', d.schools], ['Beneficiaries', d.beneficiaries], ['Field activities', d.activities], ['Session reflections', d.reflections], ['Donors', d.donors], ['Grants', d.grants], ['Users', d.users], ['Roles', d.roles], ['Audit events', d.audit]];
  let size = 0;
  try { size = (localStorage.getItem('kf_crm_db_v5') || '').length; } catch { /* unavailable */ }

  const backup = () => {
    download(new Blob([JSON.stringify(db.data, null, 2)], { type: 'application/json' }), `karunodaya_crm_backup_${today()}.json`);
    db.log('Exported', 'settings', '—', 'Full JSON backup');
    toast('Backup downloaded');
  };
  const xlsx = () => {
    type Rec = Record<string, unknown>;
    const auto = (rows: Rec[]): ExportColumn<Rec>[] => uniq(rows.flatMap((r) => Object.keys(r)))
      .filter((k) => !['password', 'permissions', 'values', 'indicators'].includes(k))
      .map((k) => ({ label: k, value: (r: Rec) => (Array.isArray(r[k]) ? (r[k] as unknown[]).join(', ') : r[k]) }));
    const keys = ['programs', 'schools', 'beneficiaries', 'activities', 'reflections', 'donors', 'grants', 'users', 'audit'] as const;
    exportExcel('Karunodaya CRM full export', keys.map((k) => { const rows = db.data[k] as unknown as Rec[]; return { name: k, columns: auto(rows), rows }; }));
    db.log('Exported', 'settings', '—', 'Full Excel workbook');
  };
  const reset = async () => {
    if (!(await confirm({ title: 'Reset all data?', message: 'Every change made in this browser — records, users, roles and settings — will be replaced with the original demo data.', confirmLabel: 'Reset data' }))) return;
    db.reset();
    toast('Demo data restored');
    afterReplace();
  };
  const restore = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const obj = JSON.parse(await file.text()) as Partial<DB>;
      if (!obj.programs || !obj.users || !obj.roles) throw new Error('Not a Karunodaya CRM backup');
      if (!(await confirm({ title: 'Restore this backup?', message: `${obj.beneficiaries?.length || 0} beneficiaries, ${obj.users.length} users. Current data will be replaced.`, confirmLabel: 'Restore' }))) return;
      db.data = obj as DB;
      db.save();
      db.log('Imported', 'settings', '—', 'Restored JSON backup');
      toast('Backup restored');
      afterReplace();
    } catch (err) { toast('Could not restore: ' + (err as Error).message, 'error'); }
  };

  return (
    <>
      <div className="data-grid">
        <div className="card data-card"><span className="icon-lg"><Icon name="download" /></span><h2>Download backup</h2><p>Full JSON snapshot of every record, user and role. Keep it somewhere safe.</p><button className="btn" onClick={backup}><Icon name="download" />Download .json</button></div>
        <div className="card data-card"><span className="icon-lg"><Icon name="excel" /></span><h2>Export all to Excel</h2><p>One workbook with a sheet per register — handy for Looker Studio or donor audits.</p><button className="btn" onClick={xlsx}><Icon name="excel" />Export workbook</button></div>
        {canEdit && <>
          <div className="card data-card"><span className="icon-lg"><Icon name="upload" /></span><h2>Restore backup</h2><p>Replace all data with a previously downloaded JSON backup.</p><label className="btn"><Icon name="upload" />Choose file<input type="file" accept=".json" className="sr-only" onChange={(e) => restore(e.currentTarget)} /></label></div>
          <div className="card data-card danger"><span className="icon-lg"><Icon name="refresh" /></span><h2>Reset demo data</h2><p>Discard every change made in this browser and reload the original demo dataset.</p><button className="btn btn-danger" onClick={reset}>Reset data</button></div>
        </>}
      </div>
      <div className="card" style={{ marginTop: 16, maxWidth: 560 }}>
        <div className="card-head"><div><h2>Storage</h2><div className="sub">Mockup stores data in this browser (localStorage) · {(size / 1024).toFixed(0)} KB used</div></div></div>
        <div className="card-body">
          <table className="table compact storage-table"><tbody>{counts.map(([l, a]) => <tr key={l}><td>{l}</td><td>{num((a || []).length)}</td></tr>)}</tbody></table>
        </div>
      </div>
    </>
  );
}

export default function SettingsPage() {
  useDb();
  useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const qtab = params.get('tab') as Tab | null;
  const [tab, setTab] = useState<Tab>(qtab && TABS.some((t) => t.id === qtab) ? qtab : 'org');
  const [orgKey, setOrgKey] = useState(0); // bump to re-initialise the org form from the db
  const canEdit = auth.can('settings', 'edit');

  // after reset/restore the whole dataset changed: re-read the org form, or sign out if our account is gone
  const afterReplace = () => {
    setOrgKey((k) => k + 1);
    if (!auth.user()) { auth.logout(); navigate('/login', { replace: true }); }
  };

  return (
    <>
      <PageHead title="Settings" sub="Organisation profile, dropdown master lists, preferences and data backup." />
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>
      <section className={`card settings-card ${tab === 'org' ? '' : 'hidden'}`}>
        <OrgPanel key={orgKey} canEdit={canEdit} onReset={() => setOrgKey((k) => k + 1)} />
      </section>
      <section className={tab === 'masters' ? '' : 'hidden'}>
        {!canEdit && <div className="card" style={{ padding: '12px 16px', marginBottom: 14, color: 'var(--ink-2)' }}><Icon name="lock" /> You can view master lists but not change them.</div>}
        <div className="master-grid">{Object.keys(MASTER_LABELS).map((k) => <MasterCard key={k} k={k} canEdit={canEdit} />)}</div>
      </section>
      <section className={`card settings-card ${tab === 'prefs' ? '' : 'hidden'}`}>
        <PrefsPanel />
      </section>
      <section className={tab === 'data' ? '' : 'hidden'}>
        <DataPanel canEdit={canEdit} afterReplace={afterReplace} />
      </section>
    </>
  );
}
