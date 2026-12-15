/* Roles & Permissions module — role CRUD + module × action permission matrix. */
import { Fragment, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { db, useDb } from '@/store/db';
import { auth, useAuth } from '@/store/auth';
import { LABELS, NAV } from '@/config/nav';
import { exportExcel, exportPdf, type ExportColumn } from '@/lib/export';
import { PageHead } from '@/components/ui/display';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { confirm, openDialog } from '@/components/ui/dialogs';
import { toast } from '@/components/ui/toast';
import { ExportButton } from '@/components/ui/ExportButton';
import { FormFields, useForm, type FieldDef } from '@/components/ui/Form';
import { ACTIONS, MODULES, type Action, type ModuleKey, type Permission, type PermissionMap, type Role } from '@/types/models';
import './roles.css';

// Which actions make sense per module
const APPLIES: Partial<Record<ModuleKey, Action[]>> = {
  dashboard: ['view', 'export'], reports: ['view', 'export'], audit: ['view', 'delete', 'export'], settings: ['view', 'edit'],
};
const applies = (m: ModuleKey, a: Action) => (APPLIES[m] || ACTIONS).includes(a);
const usersIn = (id: string) => db.all('users').filter((u) => u.role === id);
const can = (a: Action) => auth.can('roles', a);
const blank = (): Permission => ({ view: false, create: false, edit: false, delete: false, export: false });
const clone = (p: PermissionMap): PermissionMap => JSON.parse(JSON.stringify(p)) as PermissionMap;
const cap = (a: string) => a[0].toUpperCase() + a.slice(1);

function exportMatrix(kind: 'excel' | 'pdf') {
  const roles = db.all('roles');
  const rows = MODULES.map((m) => ({ m }));
  const L: Record<Action, string> = { view: 'V', create: 'C', edit: 'E', delete: 'D', export: 'X' };
  const cols: ExportColumn<{ m: ModuleKey }>[] = [
    { label: 'Module', value: (r) => LABELS[r.m] },
    ...roles.map((role) => ({ label: role.name, value: (r: { m: ModuleKey }) => { const p = role.permissions[r.m]; return ACTIONS.filter((a) => p?.[a]).map((a) => L[a]).join(' ') || '—'; } })),
  ];
  const legend = 'V = View · C = Create · E = Edit · D = Delete · X = Export';
  if (kind === 'excel') {
    const byRole: ExportColumn<Role>[] = [{ label: 'Role', value: (r) => r.name }, { label: 'Users', value: (r) => usersIn(r.id).map((u) => u.name).join(', ') }, { label: 'Description', value: (r) => r.description }];
    exportExcel<unknown>('Role Permission Matrix', [
      { name: 'Permissions', title: `Role permission matrix (${legend})`, columns: cols as ExportColumn<unknown>[], rows },
      { name: 'Users by role', columns: byRole as ExportColumn<unknown>[], rows: roles },
    ]);
  } else exportPdf({ title: 'Role Permission Matrix', subtitle: legend, columns: cols, rows, orientation: 'landscape', filename: 'Role Permission Matrix' });
  db.log('Exported', 'roles', '—', `Permission matrix (${kind.toUpperCase()})`);
}

/* ---------- new / rename / duplicate dialog ---------- */
function RoleForm({ existing, cloneFrom, close, onDone }: { existing?: Role; cloneFrom?: Role; close: () => void; onDone: (id: string) => void }) {
  const fields: FieldDef[] = [
    {
      key: 'name', label: 'Role name', required: true, span: 2,
      validate: (v) => (db.all('roles').some((r) => r.name.toLowerCase() === String(v).trim().toLowerCase() && (!existing || r.id !== existing.id)) ? 'A role with this name exists.' : ''),
    },
    { key: 'description', label: 'Description', type: 'textarea', span: 2, rows: 2 },
    ...(!existing ? [{ key: 'clone', label: 'Start with permissions of', type: 'select', span: 2, options: db.all('roles').map((r) => ({ value: r.id, label: r.name })), placeholder: 'No permissions (blank)' } as FieldDef] : []),
  ];
  const form = useForm(fields, existing
    ? { name: existing.name, description: existing.description }
    : { name: cloneFrom ? cloneFrom.name + ' (copy)' : '', description: cloneFrom ? cloneFrom.description : '', clone: cloneFrom ? cloneFrom.id : '' });

  const submit = () => {
    if (!form.validate()) return;
    const v = form.values;
    const name = String(v.name).trim();
    if (existing) {
      db.update('roles', existing.id, { name, description: v.description || '' }, name);
      onDone(existing.id);
      toast('Role updated');
    } else {
      const base = v.clone ? db.get('roles', v.clone)?.permissions : undefined;
      const perms = {} as PermissionMap;
      MODULES.forEach((m) => (perms[m] = base?.[m] ? { ...base[m] } : blank()));
      let id = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'role';
      while (db.get('roles', id)) id += '_2';
      db.insert('roles', { id, name, description: v.description || '', system: false, permissions: perms }, name);
      db.data.roles.push(db.data.roles.shift()!); db.save(); // keep new role at the end of the list
      onDone(id);
      toast('Role created — now set its permissions');
    }
    close();
  };

  return (
    <Modal title={existing ? 'Rename role' : 'New role'} size="sm" onClose={close}
      buttons={[{ label: 'Cancel' }, { label: existing ? 'Save' : 'Create role', cls: 'btn-primary', onClick: submit }]}>
      <FormFields form={form} />
    </Modal>
  );
}

export default function RolesPage() {
  useDb();
  useAuth();
  const [params] = useSearchParams();
  const qid = params.get('id');
  const roles = db.all('roles');

  const [selected, setSelected] = useState<string>(() => (qid && db.get('roles', qid) ? qid : roles[0]?.id ?? ''));
  const [draft, setDraft] = useState<PermissionMap>(() => { const r0 = db.get('roles', selected) ?? roles[0]; return r0 ? clone(r0.permissions) : ({} as PermissionMap); });

  const select = (id: string) => {
    const r = db.get('roles', id);
    if (!r) return;
    setSelected(id);
    setDraft(clone(r.permissions));
  };

  // the selected role may disappear (deleted elsewhere / data reset)
  const role = db.get('roles', selected) ?? roles[0];
  useEffect(() => { if (role && role.id !== selected) select(role.id); });

  const dirty = !!role && JSON.stringify(draft) !== JSON.stringify(role.permissions);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  if (!role) return <PageHead title="Roles & Permissions" sub="No roles defined." />;

  const lock = role.id === 'super_admin' || !can('edit');
  const n = usersIn(role.id).length;

  const pickRole = async (id: string) => {
    if (id === selected) return;
    if (dirty && !(await confirm({ title: 'Discard unsaved changes?', message: 'You have unsaved permission changes for this role.', confirmLabel: 'Discard', danger: true }))) return;
    select(id);
  };

  const setPerm = (d: PermissionMap, m: ModuleKey, a: Action, on: boolean) => {
    d[m] = d[m] || blank();
    d[m][a] = on;
    if (on && a !== 'view') d[m].view = true; // any action implies view
    if (!on && a === 'view') ACTIONS.forEach((x) => (d[m][x] = false)); // no view → nothing
  };
  const edit = (fn: (d: PermissionMap) => void) => setDraft((cur) => { const d = clone(cur); fn(d); return d; });
  const toggleCol = (a: Action) => edit((d) => { const mods = MODULES.filter((m) => applies(m, a)); const on = !mods.every((m) => d[m]?.[a]); mods.forEach((m) => setPerm(d, m, a, on)); });
  const toggleRow = (m: ModuleKey) => edit((d) => { const acts = ACTIONS.filter((a) => applies(m, a)); const on = !acts.every((a) => d[m]?.[a]); acts.forEach((a) => setPerm(d, m, a, on)); });

  const save = () => {
    const changes: string[] = [];
    MODULES.forEach((m) => ACTIONS.forEach((a) => { if (!!role.permissions[m]?.[a] !== !!draft[m]?.[a]) changes.push(`${LABELS[m]}.${a} ${draft[m]?.[a] ? '+' : '−'}`); }));
    db.update('roles', role.id, { permissions: clone(draft) }, `${role.name}: ${changes.slice(0, 6).join(', ')}${changes.length > 6 ? '…' : ''}`, 'Permissions changed');
    toast(`Permissions saved for ${role.name} — ${usersIn(role.id).length} users affected`);
    // the signed-in user's own permissions may have changed — the shell re-renders via useAuth
  };

  const roleForm = (existing?: Role, cloneFrom?: Role) => openDialog((close) => <RoleForm existing={existing} cloneFrom={cloneFrom} close={close} onDone={select} />);

  const del = async (r: Role) => {
    const cnt = usersIn(r.id).length;
    if (cnt) return toast(`${cnt} user(s) still have the ${r.name} role. Reassign them first.`, 'error');
    if (!(await confirm({ title: 'Delete role?', message: <>The <strong>{r.name}</strong> role will be permanently removed.</> }))) return;
    db.remove('roles', r.id, r.name);
    const first = db.all('roles')[0];
    if (first) select(first.id);
    toast('Role deleted');
  };

  return (
    <>
      <PageHead
        title="Roles & Permissions"
        sub="Define what each role can view, create, edit, delete and export. Changes apply to every user with that role."
        actions={<>
          {can('export') && <ExportButton onExcel={() => exportMatrix('excel')} onPdf={() => exportMatrix('pdf')} />}
          {can('create') && <button className="btn btn-primary" onClick={() => roleForm()}><Icon name="plus" />New role</button>}
        </>}
      />
      <div className="roles-layout">
        <aside className="role-list" aria-label="Roles">
          {roles.map((r) => {
            const cnt = usersIn(r.id).length;
            const mods = Object.values(r.permissions).filter((p) => p.view).length;
            return (
              <button key={r.id} className={`role-item ${r.id === selected ? 'on' : ''}`} onClick={() => pickRole(r.id)}>
                <div className="rt"><strong>{r.name}</strong>{r.system && <span className="badge plain">System</span>}</div>
                <p>{r.description || ''}</p>
                <div className="meta"><span className="chip"><Icon name="users" />{cnt} user{cnt === 1 ? '' : 's'}</span><span className="chip">{mods} modules</span></div>
              </button>
            );
          })}
        </aside>
        <section className="card role-editor">
          <div className="re-head">
            <div>
              <h2>{role.name} {role.system && <span className="badge plain">System role</span>}</h2>
              <p>{role.description || ''}</p>
              <div className="chips" style={{ marginTop: 8 }}>
                {usersIn(role.id).slice(0, 6).map((u) => <span key={u.id} className="chip">{u.name}</span>)}
                {n > 6 && <span className="chip">+{n - 6} more</span>}
                {!n && <span className="muted" style={{ fontSize: 12.5 }}>No users assigned</span>}
              </div>
            </div>
            <div className="re-actions">
              {can('edit') && <button className="btn btn-sm" onClick={() => roleForm(role)}><Icon name="edit" />Rename</button>}
              {can('create') && <button className="btn btn-sm" onClick={() => roleForm(undefined, role)}><Icon name="copy" />Duplicate</button>}
              {can('delete') && !role.system && <button className="btn btn-sm btn-ghost" onClick={() => del(role)}><Icon name="trash" />Delete</button>}
            </div>
          </div>
          {role.id === 'super_admin'
            ? <div className="lock-note"><Icon name="lock" />Super Admin always has full access so the organisation can never be locked out.</div>
            : !can('edit') ? <div className="lock-note"><Icon name="lock" />Your role can view permissions but not change them.</div> : null}
          <div className="table-wrap">
            <table className="matrix">
              <thead>
                <tr>
                  <th>Module</th>
                  {ACTIONS.map((a) => (
                    <th key={a}>{cap(a)}{!lock && <button className="col-toggle" onClick={() => toggleCol(a)}>toggle all</button>}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {NAV.map((g) => (
                  <Fragment key={g.group}>
                    <tr className="grp"><td colSpan={ACTIONS.length + 1}>{g.group}</td></tr>
                    {g.items.map((i) => (
                      <tr key={i.key}>
                        <td><div className="mod"><Icon name={i.key} />{i.label}{!lock && <button className="row-toggle" onClick={() => toggleRow(i.key)}>all</button>}</div></td>
                        {ACTIONS.map((a) => (applies(i.key, a)
                          ? <td key={a}><input type="checkbox" checked={!!draft[i.key]?.[a]} disabled={lock} aria-label={`${i.label} ${a}`} onChange={(e) => { const on = e.target.checked; edit((d) => setPerm(d, i.key, a, on)); }} /></td>
                          : <td key={a} className="na" title="Not applicable">—</td>))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <div className="re-foot">
            {dirty
              ? <span className="dirty">● Unsaved changes</span>
              : <span className="clean">{Object.values(draft).filter((p) => p.view).length} of {MODULES.length} modules visible to this role</span>}
            {!lock && <>
              <button className="btn" disabled={!dirty} onClick={() => select(role.id)}>Discard</button>
              <button className="btn btn-primary" disabled={!dirty} onClick={save}><Icon name="save" />Save permissions</button>
            </>}
          </div>
        </section>
      </div>
    </>
  );
}
