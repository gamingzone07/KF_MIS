/* Users module — accounts, role assignment, program scope */
(function () {
  if (!App.init('users')) return;
  const { esc } = Util;
  const me = Auth.user();
  const roleName = (id) => (Store.get('roles', id) || {}).name || id;
  const roleOptions = () => Store.all('roles').map((r) => ({ value: r.id, label: r.name }));
  const allProgramOptions = () => Store.all('programs').map((p) => ({ value: p.id, label: `${p.name}` }));
  const superAdmins = () => Store.all('users').filter((u) => u.role === 'super_admin' && u.status === 'Active');

  const fields = (v, existing) => [
    { type: 'section', label: 'Account' },
    { key: 'name', label: 'Full name', required: true },
    { key: 'email', label: 'Email (login ID)', type: 'email', required: true },
    { key: 'phone', label: 'Mobile', type: 'tel', pattern: '^[6-9]\\d{9}$', patternMsg: 'Enter a 10-digit mobile number.', maxlength: 10 },
    { key: 'designation', label: 'Designation' },
    ...(!existing ? [
      { key: 'password', label: 'Temporary password', type: 'password', required: true, pattern: '^(?=.*\\d).{6,}$', patternMsg: 'At least 6 characters including a number.', help: 'User will be asked to change it at first login.' },
      { key: 'confirm', label: 'Confirm password', type: 'password', required: true, validate: (val, all) => (val !== all.password ? 'Passwords do not match.' : '') },
    ] : []),
    { type: 'section', label: 'Access' },
    { key: 'role', label: 'Role', type: 'select', options: roleOptions(), required: true, rerender: true, help: v.role ? (Store.get('roles', v.role) || {}).description : 'The role decides which modules and actions are available.' },
    { key: 'status', label: 'Status', type: 'radio', options: ['Active', 'Inactive'], required: true },
    { key: 'programs', label: 'Program access', type: 'checkboxes', options: allProgramOptions(), span: 2, help: 'Leave all unchecked to give access to every program. Data in every module is filtered to these programs.' },
  ];

  const columns = [
    { key: 'name', label: 'User', render: (r) => `<div class="who">${UI.avatar(r.name)}<div class="who-text"><strong>${esc(r.name)}${r.id === me.id ? '<span class="you">YOU</span>' : ''}</strong><span>${esc(r.email)}</span></div></div>` },
    { key: 'role', label: 'Role', value: (r) => roleName(r.role), render: (r) => `<span class="badge brand plain">${esc(roleName(r.role))}</span><span class="cell-sub">${esc(r.designation || '')}</span>` },
    { key: 'programs', label: 'Program access', sortable: false, render: (r) => (r.programs && r.programs.length ? `<div class="chips">${r.programs.map(UI.programChip).join('')}</div>` : '<span class="chip">All programs</span>'), value: (r) => (r.programs && r.programs.length ? r.programs.join(', ') : 'All') },
    { key: 'phone', label: 'Mobile' },
    { key: 'lastLogin', label: 'Last login', render: (r) => (r.lastLogin ? `${Util.ago(r.lastLogin)}<span class="cell-sub">${Util.dateTime(r.lastLogin)}</span>` : '<span class="muted">Never</span>') },
    { key: 'status', label: 'Status', render: (r) => UI.badge(r.status) },
  ];

  let page = null;
  page = UI.crud({
    module: 'users', collection: 'users', entity: 'User', entityPlural: 'Users', idPrefix: 'USR', idWidth: 3, scoped: false,
    columns, fields, formSize: 'lg', exportName: 'Users', dateFilter: { key: 'lastLogin', label: 'Last login' }, defaultSort: { key: 'name', dir: 'asc' },
    exportColumns: [
      { label: 'ID', value: (r) => r.id }, { label: 'Name', value: (r) => r.name }, { label: 'Email', value: (r) => r.email }, { label: 'Mobile', value: (r) => r.phone },
      { label: 'Designation', value: (r) => r.designation }, { label: 'Role', value: (r) => roleName(r.role) }, { label: 'Program Access', value: (r) => (r.programs && r.programs.length ? r.programs.join(', ') : 'All') },
      { label: 'Status', value: (r) => r.status }, { label: 'Last Login', value: (r) => (r.lastLogin ? Util.dateTime(r.lastLogin) : '') }, { label: 'Created', value: (r) => r.created },
    ],
    searchKeys: (r) => `${r.name} ${r.email} ${r.phone} ${r.designation} ${roleName(r.role)}`,
    filters: [
      { key: 'role', label: 'Role', options: roleOptions() },
      { key: 'status', label: 'Status', options: ['Active', 'Inactive'] },
      { key: 'program', label: 'Program', options: allProgramOptions(), match: (r, v) => !r.programs || !r.programs.length || r.programs.includes(v) },
    ],
    defaults: () => ({ status: 'Active', role: 'facilitator', programs: [] }),
    toForm: (r) => ({ ...r, programs: [...(r.programs || [])] }),
    toRecord: (v, existing) => {
      const rec = { name: v.name.trim(), email: v.email.trim().toLowerCase(), phone: v.phone, designation: v.designation, role: v.role, status: v.status, programs: v.programs || [] };
      if (!existing) { rec.password = v.password; rec.created = Util.today(); rec.lastLogin = ''; }
      return rec;
    },
    validate: (v, existing) => {
      if (Store.all('users').some((u) => u.email.toLowerCase() === v.email.trim().toLowerCase() && u.id !== (existing && existing.id))) return { key: 'email', msg: 'Another user already uses this email.' };
      if (existing && existing.id === me.id && v.status !== 'Active') return { key: 'status', msg: "You can't deactivate your own account." };
      if (existing && existing.role === 'super_admin' && (v.role !== 'super_admin' || v.status !== 'Active') && superAdmins().length <= 1) return { key: 'role', msg: 'At least one active Super Admin is required.' };
      return null;
    },
    afterSave: (rec) => { if (rec.email === me.email) location.reload(); },
    canDelete: (r) => (r.id === me.id ? "You can't delete your own account." : r.role === 'super_admin' && superAdmins().length <= 1 ? 'At least one active Super Admin is required.' : true),
    statsMount: '#stats',
    stats: (rows) => [
      { label: 'Total users', value: rows.length, meta: `${rows.filter((r) => r.status === 'Active').length} active · ${rows.filter((r) => r.status !== 'Active').length} inactive`, icon: 'users' },
      { label: 'Field facilitators', value: rows.filter((r) => r.role === 'facilitator').length, meta: 'program-scoped accounts', icon: 'pin' },
      { label: 'Roles in use', value: Util.uniq(rows.map((r) => r.role)).length, meta: `of ${Store.all('roles').length} defined roles`, icon: 'roles' },
      { label: 'Active in last 7 days', value: rows.filter((r) => r.lastLogin && Date.now() - new Date(r.lastLogin) < 7 * 864e5).length, meta: 'based on last login', icon: 'checkCircle' },
    ],
    onRefresh: () => renderRoles(),
    rowActionsExtra: (r) => (Auth.can('users', 'edit') ? [
      { icon: 'key', title: 'Reset password', onClick: resetPassword },
      ...(r.id !== me.id ? [{ icon: r.status === 'Active' ? 'ban' : 'checkCircle', title: r.status === 'Active' ? 'Deactivate' : 'Activate', onClick: toggleStatus }] : []),
    ] : []),
    bulkActions: Auth.can('users', 'edit') ? [{ label: 'Deactivate', icon: 'ban', onClick: (ids, t) => { const n = ids.filter((id) => id !== me.id); n.forEach((id) => (Store.get('users', id).status = 'Inactive')); Store.save(); Store.log('Updated', 'users', `${n.length} records`, 'Bulk deactivate'); t.state.sel.clear(); t.refresh(); UI.toast(`${n.length} users deactivated`); } }] : [],
    detail: (r) => {
      const role = Store.get('roles', r.role);
      const acts = Store.all('audit').filter((a) => a.user === r.name).slice(0, 6);
      return `<div style="display:flex;align-items:center;gap:14px;margin-bottom:18px">${UI.avatar(r.name, 52)}<div><strong style="font-size:16px">${esc(r.name)}</strong><div class="muted">${esc(r.designation || '')}</div><div style="margin-top:4px">${UI.badge(r.status)}</div></div></div>
        <dl class="dl"><dt>Email</dt><dd>${esc(r.email)}</dd><dt>Mobile</dt><dd>${esc(r.phone || '—')}</dd><dt>Role</dt><dd>${esc(role ? role.name : r.role)}</dd>
        <dt>Program access</dt><dd>${r.programs && r.programs.length ? r.programs.map(UI.programChip).join(' ') : 'All programs'}</dd><dt>Last login</dt><dd>${Util.dateTime(r.lastLogin)}</dd><dt>Created</dt><dd>${Util.date(r.created)}</dd></dl>
        ${role ? `<div class="detail-section"><h3>Permissions via “${esc(role.name)}”</h3><div class="chips">${Object.entries(role.permissions).filter(([, p]) => p.view).map(([m, p]) => `<span class="chip">${esc(App.LABELS[m])}: ${['create', 'edit', 'delete', 'export'].filter((a) => p[a]).join(', ') || 'view'}</span>`).join('')}</div></div>` : ''}
        <div class="detail-section"><h3>Recent activity</h3>${acts.length ? `<ul class="list-plain">${acts.map((a) => `<li><strong>${esc(a.action)}</strong> · ${esc(App.LABELS[a.module] || a.module)} ${a.record !== '—' ? esc(a.record) : ''}<div class="muted" style="font-size:12px">${Util.dateTime(a.at)}</div></li>`).join('')}</ul>` : '<p class="muted">No recorded activity.</p>'}</div>`;
    },
  });

  function resetPassword(r) {
    const temp = 'Kf' + Math.random().toString(36).slice(2, 7) + Math.floor(Math.random() * 90 + 10);
    UI.confirm({ title: `Reset password for ${r.name}?`, message: 'A temporary password will be generated. The user must change it at next login.', confirmLabel: 'Reset password', danger: false }).then((ok) => {
      if (!ok) return;
      Store.update('users', r.id, { password: temp }, `${r.name} — password reset`, 'Password reset');
      UI.modal({ title: 'Temporary password', size: 'sm', body: `<p class="secondary">Share this securely with <strong>${esc(r.name)}</strong>:</p><div class="temp-pw">${temp}</div><p class="muted" style="font-size:12.5px">In production this would be emailed to ${esc(r.email)} instead of shown here.</p>`, buttons: [{ label: 'Done', cls: 'btn-primary' }] });
    });
  }
  function toggleStatus(r) {
    const next = r.status === 'Active' ? 'Inactive' : 'Active';
    if (next === 'Inactive' && r.role === 'super_admin' && superAdmins().length <= 1) return UI.toast('At least one active Super Admin is required.', 'error');
    Store.update('users', r.id, { status: next }, r.name, next === 'Active' ? 'Activated' : 'Deactivated');
    page.refresh(); UI.toast(`${r.name} ${next === 'Active' ? 'activated' : 'deactivated'}`);
  }

  function renderRoles() {
    const cur = (page && page.table.state.f.role) || '';
    const users = Store.all('users');
    const el = document.getElementById('role-strip');
    el.innerHTML = Store.all('roles').map((r) => `<button class="role-pill ${cur === r.id ? 'on' : ''}" data-r="${r.id}">${esc(r.name)} <b>${users.filter((u) => u.role === r.id).length}</b></button>`).join('') +
      (Auth.can('roles') ? `<a class="role-pill" href="../roles/roles.html">${UI.icon('roles')}Manage roles</a>` : '');
    el.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => page.table.setFilter('role', cur === b.dataset.r ? '' : b.dataset.r)));
  }
  renderRoles();

  ['role', 'status'].forEach((k) => Util.qs(k) && page.table.setFilter(k, Util.qs(k)));
  const id = Util.qs('id'); if (id) { const r = Store.get('users', id); r && page.openDetail(r); }
})();
