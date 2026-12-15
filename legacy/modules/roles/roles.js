/* Roles & Permissions module — role CRUD + module × action permission matrix */
(function () {
  if (!App.init('roles')) return;
  const { esc, icon } = { esc: Util.esc, icon: UI.icon };
  const can = (a) => Auth.can('roles', a);
  const ACTIONS = ['view', 'create', 'edit', 'delete', 'export'];
  // Which actions make sense per module
  const APPLIES = {
    dashboard: ['view', 'export'], reports: ['view', 'export'], audit: ['view', 'delete', 'export'], settings: ['view', 'edit'],
  };
  const applies = (m, a) => (APPLIES[m] || ACTIONS).includes(a);
  const usersIn = (id) => Store.all('users').filter((u) => u.role === id);
  const me = Auth.user();

  let selected = Util.qs('id') && Store.get('roles', Util.qs('id')) ? Util.qs('id') : Store.all('roles')[0].id;
  let draft = null; // working copy of permissions
  let dirty = false;

  const listEl = document.getElementById('role-list');
  const edEl = document.getElementById('role-editor');
  const actions = document.getElementById('page-actions');

  // header actions
  if (Auth.can('roles', 'export')) UI.exportButton(actions, { onExcel: () => exportMatrix('excel'), onPdf: () => exportMatrix('pdf') });
  if (can('create')) { const b = Util.h(`<button class="btn btn-primary">${icon('plus')}New role</button>`); b.addEventListener('click', () => roleForm()); actions.appendChild(b); }

  function renderList() {
    listEl.innerHTML = Store.all('roles').map((r) => {
      const n = usersIn(r.id).length;
      const mods = Object.values(r.permissions).filter((p) => p.view).length;
      return `<button class="role-item ${r.id === selected ? 'on' : ''}" data-id="${r.id}"><div class="rt"><strong>${esc(r.name)}</strong>${r.system ? '<span class="badge plain">System</span>' : ''}</div>
        <p>${esc(r.description || '')}</p><div class="meta"><span class="chip">${icon('users')}${n} user${n === 1 ? '' : 's'}</span><span class="chip">${mods} modules</span></div></button>`;
    }).join('');
  }
  listEl.addEventListener('click', async (e) => {
    const b = e.target.closest('.role-item'); if (!b || b.dataset.id === selected) return;
    if (dirty && !(await UI.confirm({ title: 'Discard unsaved changes?', message: 'You have unsaved permission changes for this role.', confirmLabel: 'Discard', danger: true }))) return;
    select(b.dataset.id);
  });

  function select(id) {
    selected = id; const r = Store.get('roles', id);
    draft = JSON.parse(JSON.stringify(r.permissions)); dirty = false;
    renderList(); renderEditor();
  }

  const locked = (r) => r.id === 'super_admin' || !can('edit');

  function renderEditor() {
    const r = Store.get('roles', selected);
    const lock = locked(r);
    const n = usersIn(r.id).length;
    edEl.innerHTML = `<div class="re-head"><div><h2>${esc(r.name)} ${r.system ? '<span class="badge plain">System role</span>' : ''}</h2><p>${esc(r.description || '')}</p>
        <div class="chips" style="margin-top:8px">${usersIn(r.id).slice(0, 6).map((u) => `<span class="chip">${esc(u.name)}</span>`).join('')}${n > 6 ? `<span class="chip">+${n - 6} more</span>` : ''}${!n ? '<span class="muted" style="font-size:12.5px">No users assigned</span>' : ''}</div></div>
      <div class="re-actions">
        ${can('edit') ? `<button class="btn btn-sm" data-a="edit">${icon('edit')}Rename</button>` : ''}
        ${can('create') ? `<button class="btn btn-sm" data-a="dup">${icon('copy')}Duplicate</button>` : ''}
        ${can('delete') && !r.system ? `<button class="btn btn-sm btn-ghost" data-a="del">${icon('trash')}Delete</button>` : ''}
      </div></div>
      ${r.id === 'super_admin' ? `<div class="lock-note">${icon('lock')}Super Admin always has full access so the organisation can never be locked out.</div>` : !can('edit') ? `<div class="lock-note">${icon('lock')}Your role can view permissions but not change them.</div>` : ''}
      <div class="table-wrap"><table class="matrix"><thead><tr><th>Module</th>${ACTIONS.map((a) => `<th>${a[0].toUpperCase() + a.slice(1)}${lock ? '' : `<button class="col-toggle" data-col="${a}">toggle all</button>`}</th>`).join('')}</tr></thead>
      <tbody>${App.NAV.map((g) => `<tr class="grp"><td colspan="${ACTIONS.length + 1}">${esc(g.group)}</td></tr>` + g.items.map((i) => `<tr><td><div class="mod">${icon(i.key)}${esc(i.label)}${lock ? '' : `<button class="row-toggle" data-row="${i.key}">all</button>`}</div></td>
        ${ACTIONS.map((a) => (applies(i.key, a) ? `<td><input type="checkbox" data-m="${i.key}" data-a="${a}" ${draft[i.key] && draft[i.key][a] ? 'checked' : ''} ${lock ? 'disabled' : ''} aria-label="${esc(i.label)} ${a}"></td>` : '<td class="na" title="Not applicable">—</td>')).join('')}</tr>`).join('')).join('')}</tbody></table></div>
      <div class="re-foot">${dirty ? '<span class="dirty">● Unsaved changes</span>' : `<span class="clean">${Object.values(draft).filter((p) => p.view).length} of ${Seed.MODULES.length} modules visible to this role</span>`}
        ${lock ? '' : `<button class="btn" data-a="discard" ${dirty ? '' : 'disabled'}>Discard</button><button class="btn btn-primary" data-a="save" ${dirty ? '' : 'disabled'}>${icon('save')}Save permissions</button>`}</div>`;
  }

  edEl.addEventListener('change', (e) => {
    const cb = e.target.closest('input[data-m]'); if (!cb) return;
    setPerm(cb.dataset.m, cb.dataset.a, cb.checked); markDirty();
  });
  edEl.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.col) { const a = b.dataset.col; const mods = Seed.MODULES.filter((m) => applies(m, a)); const on = !mods.every((m) => draft[m][a]); mods.forEach((m) => setPerm(m, a, on)); markDirty(); }
    else if (b.dataset.row) { const m = b.dataset.row; const acts = ACTIONS.filter((a) => applies(m, a)); const on = !acts.every((a) => draft[m][a]); acts.forEach((a) => setPerm(m, a, on)); markDirty(); }
    else if (b.dataset.a === 'save') save();
    else if (b.dataset.a === 'discard') select(selected);
    else if (b.dataset.a === 'edit') roleForm(Store.get('roles', selected));
    else if (b.dataset.a === 'dup') roleForm(null, Store.get('roles', selected));
    else if (b.dataset.a === 'del') del(Store.get('roles', selected));
  });

  function setPerm(m, a, on) {
    draft[m] = draft[m] || { view: false, create: false, edit: false, delete: false, export: false };
    draft[m][a] = on;
    if (on && a !== 'view') draft[m].view = true;          // any action implies view
    if (!on && a === 'view') ACTIONS.forEach((x) => (draft[m][x] = false)); // no view → nothing
  }
  function markDirty() { dirty = JSON.stringify(draft) !== JSON.stringify(Store.get('roles', selected).permissions); renderEditor(); }

  function save() {
    const r = Store.get('roles', selected);
    const changes = [];
    Seed.MODULES.forEach((m) => ACTIONS.forEach((a) => { if (!!r.permissions[m][a] !== !!draft[m][a]) changes.push(`${App.LABELS[m]}.${a} ${draft[m][a] ? '+' : '−'}`); }));
    Store.update('roles', r.id, { permissions: JSON.parse(JSON.stringify(draft)) }, `${r.name}: ${changes.slice(0, 6).join(', ')}${changes.length > 6 ? '…' : ''}`, 'Permissions changed');
    dirty = false; renderList(); renderEditor();
    UI.toast(`Permissions saved for ${r.name} — ${usersIn(r.id).length} users affected`);
    if (me.role === r.id) setTimeout(() => location.reload(), 900);
  }

  function roleForm(existing, cloneFrom) {
    const f = UI.form([
      { key: 'name', label: 'Role name', required: true, span: 2, validate: (v) => (Store.all('roles').some((r) => r.name.toLowerCase() === v.trim().toLowerCase() && (!existing || r.id !== existing.id)) ? 'A role with this name exists.' : '') },
      { key: 'description', label: 'Description', type: 'textarea', span: 2, rows: 2 },
      ...(!existing ? [{ key: 'clone', label: 'Start with permissions of', type: 'select', span: 2, options: [{ value: '', label: 'No permissions (blank)' }, ...Store.all('roles').map((r) => ({ value: r.id, label: r.name }))], placeholder: 'No permissions (blank)' }] : []),
    ], existing ? { name: existing.name, description: existing.description } : { name: cloneFrom ? cloneFrom.name + ' (copy)' : '', description: cloneFrom ? cloneFrom.description : '', clone: cloneFrom ? cloneFrom.id : '' });
    UI.modal({ title: existing ? 'Rename role' : 'New role', size: 'sm', body: f.el, buttons: [{ label: 'Cancel' }, { label: existing ? 'Save' : 'Create role', cls: 'btn-primary', onClick: (api) => {
      if (!f.validate()) return;
      const v = f.values();
      if (existing) { Store.update('roles', existing.id, { name: v.name.trim(), description: v.description }, v.name); select(existing.id); UI.toast('Role updated'); }
      else {
        const base = v.clone ? Store.get('roles', v.clone).permissions : null;
        const perms = {}; Seed.MODULES.forEach((m) => (perms[m] = base ? { ...base[m] } : { view: false, create: false, edit: false, delete: false, export: false }));
        let id = v.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'role'; while (Store.get('roles', id)) id += '_2';
        Store.insert('roles', { id, name: v.name.trim(), description: v.description || '', system: false, permissions: perms }, v.name);
        Store.data.roles.push(Store.data.roles.shift()); Store.save(); // keep new role at the end of the list
        select(id); UI.toast('Role created — now set its permissions');
      }
      api.close();
    } }] });
  }

  async function del(r) {
    const n = usersIn(r.id).length;
    if (n) return UI.toast(`${n} user(s) still have the ${r.name} role. Reassign them first.`, 'error');
    if (!(await UI.confirm({ title: 'Delete role?', message: `The <strong>${esc(r.name)}</strong> role will be permanently removed.` }))) return;
    Store.remove('roles', r.id, r.name); select(Store.all('roles')[0].id); UI.toast('Role deleted');
  }

  function exportMatrix(kind) {
    const roles = Store.all('roles');
    const rows = Seed.MODULES.map((m) => ({ m }));
    const L = { view: 'V', create: 'C', edit: 'E', delete: 'D', export: 'X' };
    const cols = [{ label: 'Module', value: (r) => App.LABELS[r.m] }, ...roles.map((role) => ({ label: role.name, value: (r) => { const p = role.permissions[r.m] || {}; return ACTIONS.filter((a) => p[a]).map((a) => L[a]).join(' ') || '—'; } }))];
    const legend = 'V = View · C = Create · E = Edit · D = Delete · X = Export';
    if (kind === 'excel') Export.excel('Role Permission Matrix', [{ name: 'Permissions', title: `Role permission matrix (${legend})`, columns: cols, rows }, { name: 'Users by role', columns: [{ label: 'Role', value: (r) => r.name }, { label: 'Users', value: (r) => usersIn(r.id).map((u) => u.name).join(', ') }, { label: 'Description', value: (r) => r.description }], rows: roles }]);
    else Export.pdf({ title: 'Role Permission Matrix', subtitle: legend, columns: cols, rows, orientation: 'landscape', filename: 'Role Permission Matrix' });
    Store.log('Exported', 'roles', '—', `Permission matrix (${kind.toUpperCase()})`);
  }

  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  select(selected);
})();
