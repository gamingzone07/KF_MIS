/* Users module — accounts, role assignment, program scope. */
import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { db } from '@/store/db';
import { auth } from '@/store/auth';
import { ago, fmtDate, fmtDateTime, today, uniq } from '@/lib/util';
import { href, LABELS } from '@/config/nav';
import { isActiveProgram } from '@/config/programs';
import { useCrud, CrudActions, CrudStats, CrudTable } from '@/components/crud/useCrud';
import { Avatar, Badge, PageHead, ProgramChip } from '@/components/ui/display';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { confirm, openDialog } from '@/components/ui/dialogs';
import { toast } from '@/components/ui/toast';
import type { Column, RowAction } from '@/components/ui/DataTable';
import type { FieldDef, FormValues } from '@/components/ui/Form';
import type { ExportColumn } from '@/lib/export';
import { ACTIONS, type ModuleKey, type User } from '@/types/models';
import './users.css';

const meId = () => auth.user()?.id;
const roleName = (id: string) => db.get('roles', id)?.name || id;
const roleOptions = () => db.all('roles').map((r) => ({ value: r.id, label: r.name }));
const allProgramOptions = () => db.all('programs').filter((p) => isActiveProgram(p.id)).map((p) => ({ value: p.id, label: p.name }));
const superAdmins = () => db.all('users').filter((u) => u.role === 'super_admin' && u.status === 'Active');
const progAccess = (r: User) => (r.programs && r.programs.length ? r.programs.join(', ') : 'All');

const fields = (v: FormValues, existing?: User): FieldDef[] => [
  { type: 'section', label: 'Account' },
  { key: 'name', label: 'Full name', required: true },
  { key: 'email', label: 'Email (login ID)', type: 'email', required: true },
  { key: 'phone', label: 'Mobile', type: 'tel', pattern: '^[6-9]\\d{9}$', patternMsg: 'Enter a 10-digit mobile number.', maxlength: 10 },
  { key: 'designation', label: 'Designation' },
  ...(!existing ? [
    { key: 'password', label: 'Temporary password', type: 'password', required: true, pattern: '^(?=.*\\d).{6,}$', patternMsg: 'At least 6 characters including a number.', help: 'User will be asked to change it at first login.' },
    { key: 'confirm', label: 'Confirm password', type: 'password', required: true, validate: (val: unknown, all: FormValues) => (val !== all.password ? 'Passwords do not match.' : '') },
  ] as FieldDef[] : []),
  { type: 'section', label: 'Access' },
  { key: 'role', label: 'Role', type: 'select', options: roleOptions(), required: true, help: v.role ? db.get('roles', v.role)?.description : 'The role decides which modules and actions are available.' },
  { key: 'status', label: 'Status', type: 'radio', options: ['Active', 'Inactive'], required: true },
  { key: 'programs', label: 'Program access', type: 'checkboxes', options: allProgramOptions(), span: 2, help: 'Leave all unchecked to give access to every program. Data in every module is filtered to these programs.' },
];

const columns: Column<User>[] = [
  {
    key: 'name', label: 'User', render: (r) => (
      <div className="who"><Avatar name={r.name} /><div className="who-text"><strong>{r.name}{r.id === meId() && <span className="you">YOU</span>}</strong><span>{r.email}</span></div></div>
    ),
  },
  { key: 'role', label: 'Role', value: (r) => roleName(r.role), render: (r) => <><span className="badge brand plain">{roleName(r.role)}</span><span className="cell-sub">{r.designation || ''}</span></> },
  {
    key: 'programs', label: 'Program access', sortable: false, value: progAccess,
    render: (r) => (r.programs && r.programs.length ? <div className="chips">{r.programs.map((p) => <ProgramChip key={p} id={p} />)}</div> : <span className="chip">All programs</span>),
  },
  { key: 'phone', label: 'Mobile' },
  { key: 'lastLogin', label: 'Last login', render: (r) => (r.lastLogin ? <>{ago(r.lastLogin)}<span className="cell-sub">{fmtDateTime(r.lastLogin)}</span></> : <span className="muted">Never</span>) },
  { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
];

const exportColumns: ExportColumn<User>[] = [
  { label: 'ID', value: (r) => r.id }, { label: 'Name', value: (r) => r.name }, { label: 'Email', value: (r) => r.email }, { label: 'Mobile', value: (r) => r.phone },
  { label: 'Designation', value: (r) => r.designation }, { label: 'Role', value: (r) => roleName(r.role) }, { label: 'Program Access', value: progAccess },
  { label: 'Status', value: (r) => r.status }, { label: 'Last Login', value: (r) => (r.lastLogin ? fmtDateTime(r.lastLogin) : '') }, { label: 'Created', value: (r) => r.created },
];

function UserDetail({ r }: { r: User }) {
  const role = db.get('roles', r.role);
  const acts = db.all('audit').filter((a) => a.user === r.name).slice(0, 6);
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
        <Avatar name={r.name} size={52} />
        <div><strong style={{ fontSize: 16 }}>{r.name}</strong><div className="muted">{r.designation || ''}</div><div style={{ marginTop: 4 }}><Badge status={r.status} /></div></div>
      </div>
      <dl className="dl">
        <dt>Email</dt><dd>{r.email}</dd>
        <dt>Mobile</dt><dd>{r.phone || '—'}</dd>
        <dt>Role</dt><dd>{role ? role.name : r.role}</dd>
        <dt>Program access</dt><dd>{r.programs && r.programs.length ? r.programs.map((p, i) => <Fragment key={p}>{i > 0 && ' '}<ProgramChip id={p} /></Fragment>) : 'All programs'}</dd>
        <dt>Last login</dt><dd>{fmtDateTime(r.lastLogin)}</dd>
        <dt>Created</dt><dd>{fmtDate(r.created)}</dd>
      </dl>
      {role && (
        <div className="detail-section">
          <h3>Permissions via “{role.name}”</h3>
          <div className="chips">
            {(Object.entries(role.permissions) as [ModuleKey, Record<string, boolean>][]).filter(([, p]) => p.view).map(([m, p]) => (
              <span key={m} className="chip">{LABELS[m]}: {ACTIONS.filter((a) => a !== 'view' && p[a]).join(', ') || 'view'}</span>
            ))}
          </div>
        </div>
      )}
      <div className="detail-section">
        <h3>Recent activity</h3>
        {acts.length ? (
          <ul className="list-plain">
            {acts.map((a) => (
              <li key={a.id}><strong>{a.action}</strong> · {LABELS[a.module as ModuleKey] || a.module} {a.record !== '—' ? a.record : ''}<div className="muted" style={{ fontSize: 12 }}>{fmtDateTime(a.at)}</div></li>
            ))}
          </ul>
        ) : <p className="muted">No recorded activity.</p>}
      </div>
    </>
  );
}

async function resetPassword(r: User) {
  const temp = 'Kf' + Math.random().toString(36).slice(2, 7) + Math.floor(Math.random() * 90 + 10);
  const ok = await confirm({ title: `Reset password for ${r.name}?`, message: 'A temporary password will be generated. The user must change it at next login.', confirmLabel: 'Reset password', danger: false });
  if (!ok) return;
  db.update('users', r.id, { password: temp }, `${r.name} — password reset`, 'Password reset');
  openDialog((close) => (
    <Modal title="Temporary password" size="sm" onClose={close} buttons={[{ label: 'Done', cls: 'btn-primary' }]}>
      <p className="secondary">Share this securely with <strong>{r.name}</strong>:</p>
      <div className="temp-pw">{temp}</div>
      <p className="muted" style={{ fontSize: 12.5 }}>In production this would be emailed to {r.email} instead of shown here.</p>
    </Modal>
  ));
}

function toggleStatus(r: User) {
  const next = r.status === 'Active' ? 'Inactive' : 'Active';
  if (next === 'Inactive' && r.role === 'super_admin' && superAdmins().length <= 1) return toast('At least one active Super Admin is required.', 'error');
  db.update('users', r.id, { status: next }, r.name, next === 'Active' ? 'Activated' : 'Deactivated');
  toast(`${r.name} ${next === 'Active' ? 'activated' : 'deactivated'}`);
}

export default function UsersPage() {
  const canEditUsers = auth.can('users', 'edit');
  const crud = useCrud<User>({
    module: 'users', collection: 'users', entity: 'User', entityPlural: 'Users', idPrefix: 'USR', idWidth: 3, scoped: false,
    columns, fields, formSize: 'lg', exportName: 'Users', exportColumns,
    dateFilter: { key: 'lastLogin', label: 'Last login' }, defaultSort: { key: 'name', dir: 'asc' },
    searchKeys: (r) => `${r.name} ${r.email} ${r.phone} ${r.designation} ${roleName(r.role)}`,
    urlFilters: ['role', 'status'],
    filters: [
      { key: 'role', label: 'Role', options: roleOptions() },
      { key: 'status', label: 'Status', options: ['Active', 'Inactive'] },
      { key: 'program', label: 'Program', options: allProgramOptions(), match: (r, v) => !r.programs || !r.programs.length || r.programs.includes(v) },
    ],
    defaults: () => ({ status: 'Active', role: 'facilitator', programs: [] }),
    toForm: (r) => ({ ...r, programs: [...(r.programs || [])] }),
    toRecord: (v, existing) => {
      const rec: Partial<User> = {
        name: String(v.name).trim(), email: String(v.email).trim().toLowerCase(), phone: v.phone || '', designation: v.designation || '',
        role: v.role, status: v.status, programs: v.programs || [],
      };
      if (!existing) { rec.password = v.password; rec.created = today(); rec.lastLogin = ''; }
      return rec;
    },
    validate: (v, existing) => {
      const email = String(v.email).trim().toLowerCase();
      if (db.all('users').some((u) => u.email.toLowerCase() === email && u.id !== existing?.id)) return { key: 'email', msg: 'Another user already uses this email.' };
      if (existing && existing.id === meId() && v.status !== 'Active') return { key: 'status', msg: "You can't deactivate your own account." };
      if (existing && existing.role === 'super_admin' && (v.role !== 'super_admin' || v.status !== 'Active') && superAdmins().length <= 1) return { key: 'role', msg: 'At least one active Super Admin is required.' };
      return null;
    },
    canDelete: (r) => (r.id === meId() ? "You can't delete your own account." : r.role === 'super_admin' && superAdmins().length <= 1 ? 'At least one active Super Admin is required.' : true),
    stats: (rows) => [
      { label: 'Total users', value: rows.length, meta: `${rows.filter((r) => r.status === 'Active').length} active · ${rows.filter((r) => r.status !== 'Active').length} inactive`, icon: 'users' },
      { label: 'Field facilitators', value: rows.filter((r) => r.role === 'facilitator').length, meta: 'program-scoped accounts', icon: 'pin' },
      { label: 'Roles in use', value: uniq(rows.map((r) => r.role)).length, meta: `of ${db.all('roles').length} defined roles`, icon: 'roles' },
      { label: 'Active in last 7 days', value: rows.filter((r) => r.lastLogin && Date.now() - new Date(r.lastLogin).getTime() < 7 * 864e5).length, meta: 'based on last login', icon: 'checkCircle' },
    ],
    rowActionsExtra: (r): RowAction<User>[] => (canEditUsers ? [
      { icon: 'key', title: 'Reset password', onClick: resetPassword },
      ...(r.id !== meId() ? [{ icon: r.status === 'Active' ? 'ban' : 'checkCircle', title: r.status === 'Active' ? 'Deactivate' : 'Activate', onClick: toggleStatus } as RowAction<User>] : []),
    ] : []),
    bulkActions: canEditUsers ? [{
      label: 'Deactivate', icon: 'ban', onClick: (ids) => {
        // legacy rule: never deactivate yourself; also keep at least one active Super Admin
        const me = meId();
        let n = ids.filter((id) => id !== me);
        const admins = superAdmins().map((u) => u.id);
        if (admins.length && admins.every((id) => n.includes(id))) n = n.filter((id) => id !== admins[0]);
        n.forEach((id) => { const u = db.get('users', id); if (u) u.status = 'Inactive'; });
        db.log('Updated', 'users', `${n.length} records`, 'Bulk deactivate');
        crud.table.clearSel();
        toast(`${n.length} users deactivated`);
      },
    }] : [],
    detail: (r) => <UserDetail r={r} />,
  });

  const cur = crud.table.f.role || '';
  const users = db.all('users');

  return (
    <>
      <PageHead title="Users" sub="Staff accounts, their role and which programs' data they can see." actions={<CrudActions crud={crud} />} />
      <CrudStats crud={crud} />
      <div className="role-strip">
        {db.all('roles').map((r) => (
          <button key={r.id} className={`role-pill ${cur === r.id ? 'on' : ''}`} onClick={() => crud.table.setFilter('role', cur === r.id ? '' : r.id)}>
            {r.name} <b>{users.filter((u) => u.role === r.id).length}</b>
          </button>
        ))}
        {auth.can('roles') && <Link className="role-pill" to={href('roles')}><Icon name="roles" />Manage roles</Link>}
      </div>
      <CrudTable crud={crud} />
    </>
  );
}
