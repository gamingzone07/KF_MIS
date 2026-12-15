/* Beneficiaries module */
(function () {
  if (!App.init('beneficiaries')) return;
  const { esc } = Util;
  const STATUSES = ['Enrolled', 'Re-enrolled', 'Dropout', 'Migrated', 'Passed Out'];
  const M = Store.data.masters;

  const fields = (v) => [
    { type: 'section', label: 'Profile' },
    { key: 'name', label: 'Full name', required: true, placeholder: 'e.g. Riya Sharma' },
    { key: 'gender', label: 'Gender', type: 'radio', options: ['Female', 'Male', 'Other'], required: true },
    { key: 'age', label: 'Age', type: 'number', min: 5, max: 25, required: true },
    { key: 'community', label: 'Community', type: 'select', options: M.communities },
    { type: 'section', label: 'Program & enrolment' },
    { key: 'program', label: 'Program', type: 'select', options: UI.programOptions(), required: true, rerender: true, onChange: (vals) => (vals.location = '') },
    { key: 'location', label: 'School / Centre', type: 'select', options: () => UI.locationOptions(v.program), required: true, placeholder: v.program ? 'Select…' : 'Select a program first', disabled: !v.program },
    { key: 'grade', label: 'Grade / Class', type: 'select', options: M.grades, required: true },
    { key: 'status', label: 'Status', type: 'select', options: STATUSES, required: true, rerender: true },
    { key: 'enrolledOn', label: 'Enrolment date', type: 'date', required: true, max: Util.today() },
    ...(v.status === 'Dropout' || v.status === 'Migrated' ? [{ key: 'remarks', label: 'Reason / remarks', type: 'textarea', span: 2, required: true, placeholder: 'Why did the student drop out or migrate? Any follow-up planned?' }] : []),
    { type: 'section', label: 'Family & contact' },
    { key: 'father', label: "Father's name" },
    { key: 'mother', label: "Mother's name" },
    { key: 'mobile', label: 'Mobile number', type: 'tel', pattern: '^[6-9]\\d{9}$', patternMsg: 'Enter a 10-digit Indian mobile number.', maxlength: 10 },
    { key: 'aadhaarLast4', label: 'Aadhaar (last 4 digits)', pattern: '^\\d{4}$', patternMsg: 'Enter exactly 4 digits.', maxlength: 4, help: 'Only the last 4 digits are stored.' },
    ...(v.status !== 'Dropout' && v.status !== 'Migrated' ? [{ key: 'remarks', label: 'Remarks', type: 'textarea', span: 2 }] : []),
  ];

  const columns = [
    { key: 'name', label: 'Beneficiary', render: (r) => UI.who(r.name, `${r.id} · ${r.gender}, ${r.age} yrs`) },
    { key: 'program', label: 'Program', render: (r) => UI.programChip(r.program), value: (r) => (Store.program(r.program) || {}).name },
    { key: 'location', label: 'School / Centre', value: (r) => Store.locationName(r.location) },
    { key: 'grade', label: 'Grade', render: (r) => `<span style="white-space:nowrap">${esc(r.grade || '—')}</span>` },
    { key: 'status', label: 'Status', render: (r) => UI.badge(r.status) },
    { key: 'father', label: 'Parent / Guardian', render: (r) => `<span class="ben-contact"><span>${esc(r.father || '—')}</span><span class="cell-sub">${esc(r.mobile || 'No mobile')}</span></span>`, value: (r) => r.father },
    { key: 'enrolledOn', label: 'Enrolled', render: (r) => Util.date(r.enrolledOn) },
  ];
  const exportColumns = [
    { label: 'ID', value: (r) => r.id }, { label: 'Name', value: (r) => r.name }, { label: 'Gender', value: (r) => r.gender }, { label: 'Age', value: (r) => r.age },
    { label: 'Program', value: (r) => (Store.program(r.program) || {}).name }, { label: 'School / Centre', value: (r) => Store.locationName(r.location) },
    { label: 'Block', value: (r) => (Store.location(r.location) || {}).block }, { label: 'Grade', value: (r) => r.grade }, { label: 'Status', value: (r) => r.status },
    { label: 'Community', value: (r) => r.community }, { label: "Father's Name", value: (r) => r.father }, { label: "Mother's Name", value: (r) => r.mother },
    { label: 'Mobile No.', value: (r) => r.mobile }, { label: 'Enrolled On', value: (r) => r.enrolledOn }, { label: 'Remarks', value: (r) => r.remarks },
  ];

  let page = null;
  page = UI.crud({
    module: 'beneficiaries', collection: 'beneficiaries', entity: 'Beneficiary', entityPlural: 'Beneficiaries', idPrefix: 'BEN',
    columns, exportColumns, fields, formSize: 'lg', exportName: 'Beneficiary Register', dateFilter: { key: 'enrolledOn', label: 'Enrolled' }, pdfTitle: 'Beneficiary Register',
    defaultSort: { key: 'enrolledOn', dir: 'desc' },
    searchKeys: (r) => `${r.id} ${r.name} ${r.father} ${r.mother} ${r.mobile} ${Store.locationName(r.location)}`,
    filters: [
      { key: 'program', label: 'Program', options: UI.programOptions() },
      { key: 'status', label: 'Status', options: STATUSES },
      { key: 'location', label: 'Centre', options: UI.locationOptions() },
      { key: 'grade', label: 'Grade', options: M.grades },
      { key: 'gender', label: 'Gender', options: ['Female', 'Male'] },
    ],
    defaults: () => ({ gender: 'Female', status: 'Enrolled', enrolledOn: Util.today(), program: Auth.programIds().length === 1 ? Auth.programIds()[0] : '' }),
    toRecord: (v) => { v.name = v.name.trim().replace(/\s+/g, ' '); return v; },
    validate: (v, existing) => {
      const dup = Store.all('beneficiaries').find((b) => b.id !== (existing && existing.id) && b.name.toLowerCase() === v.name.trim().toLowerCase() && b.location === v.location && (b.father || '') === (v.father || ''));
      return dup ? { key: 'name', msg: `Possible duplicate of ${dup.id} at the same centre with the same father's name.` } : null;
    },
    statsMount: '#stats',
    stats: (rows) => {
      const active = rows.filter((r) => r.status === 'Enrolled' || r.status === 'Re-enrolled').length;
      const drop = rows.filter((r) => r.status === 'Dropout').length;
      const re = rows.filter((r) => r.status === 'Re-enrolled').length;
      return [
        { label: 'Registered', value: Util.num(rows.length), meta: `${Util.uniq(rows.map((r) => r.location)).length} schools & centres`, icon: 'beneficiaries' },
        { label: 'Currently active', value: Util.num(active), meta: `${Util.pct(active, rows.length)} of registered`, icon: 'checkCircle' },
        { label: 'Dropouts', value: Util.num(drop), meta: `Dropout rate ${Util.pct(drop, rows.length)}`, icon: 'alert' },
        { label: 'Re-enrolled', value: Util.num(re), meta: `${Util.pct(re, re + drop)} of dropouts brought back`, icon: 'refresh' },
      ];
    },
    onRefresh: () => renderStrip(),
    detail: (r) => {
      const loc = Store.location(r.location) || {};
      const sameLoc = Store.all('beneficiaries').filter((b) => b.location === r.location && b.id !== r.id).length;
      return `<div style="display:flex;align-items:center;gap:14px;margin-bottom:18px">${UI.avatar(r.name, 52)}<div><strong style="font-size:16px">${esc(r.name)}</strong><div style="margin-top:4px">${UI.badge(r.status)} ${UI.programChip(r.program)}</div></div></div>
        <div class="detail-section"><h3>Profile</h3><dl class="dl">
          <dt>Gender / Age</dt><dd>${esc(r.gender)}, ${esc(r.age)} years</dd><dt>Community</dt><dd>${esc(r.community || '—')}</dd>
          <dt>Grade</dt><dd>${esc(r.grade)}</dd><dt>Enrolled on</dt><dd>${Util.date(r.enrolledOn)}</dd>
          <dt>Aadhaar</dt><dd>${r.aadhaarLast4 ? 'XXXX-XXXX-' + esc(r.aadhaarLast4) : '—'}</dd></dl></div>
        <div class="detail-section"><h3>School / Centre</h3><dl class="dl">
          <dt>Name</dt><dd>${esc(loc.name || '—')}</dd><dt>Type</dt><dd>${esc(loc.type || '—')}</dd><dt>Block</dt><dd>${esc(loc.block || '—')}, ${esc(loc.district || '')}</dd>
          <dt>Head / Coordinator</dt><dd>${esc(loc.head || '—')}</dd><dt>Peers here</dt><dd>${sameLoc} other beneficiaries</dd></dl></div>
        <div class="detail-section"><h3>Family</h3><dl class="dl">
          <dt>Father</dt><dd>${esc(r.father || '—')}</dd><dt>Mother</dt><dd>${esc(r.mother || '—')}</dd><dt>Mobile</dt><dd>${r.mobile ? `<a href="tel:${esc(r.mobile)}">${esc(r.mobile)}</a>` : '—'}</dd></dl></div>
        ${r.remarks ? `<div class="detail-section"><h3>Remarks</h3><div class="quote">${esc(r.remarks)}</div></div>` : ''}`;
    },
    rowActionsExtra: (r) => (Auth.can('beneficiaries', 'edit') && r.status === 'Dropout' ? [{ icon: 'refresh', title: 'Mark re-enrolled', onClick: (row) => { Store.update('beneficiaries', row.id, { status: 'Re-enrolled', remarks: (row.remarks ? row.remarks + ' · ' : '') + `Re-enrolled ${Util.date(Util.today())}` }, row.name, 'Re-enrolled'); UI.toast(`${row.name} marked as re-enrolled`); page.refresh(); } }] : []),
    bulkActions: Auth.can('beneficiaries', 'edit') ? [{ label: 'Change status', icon: 'edit', onClick: (ids, t) => bulkStatus(ids, t) }] : [],
    import: {
      columns: [{ key: 'name', label: 'Student Name' }, { key: 'gender', label: 'Gender' }, { key: 'age', label: 'Age' }, { key: 'program', label: 'Program Code' }, { key: 'location', label: 'Village / Centre' }, { key: 'grade', label: 'Grade' }, { key: 'status', label: 'Status' }, { key: 'father', label: "Father's Name" }, { key: 'mother', label: "Mother's Name" }, { key: 'mobile', label: 'Mobile No.' }],
      sample: {},
      map: (o) => {
        if (!o.name) return { error: 'Student Name is empty' };
        const program = (o.program || '').toUpperCase();
        if (!Auth.programIds().includes(program)) return { error: `Unknown or not permitted program "${o.program}" (use ${Auth.programIds().join('/')})` };
        const loc = Store.all('schools').find((s) => s.program === program && s.name.toLowerCase() === String(o.location).toLowerCase());
        if (!loc) return { error: `Centre "${o.location}" not found in ${program}` };
        const status = STATUSES.find((s) => s.toLowerCase() === String(o.status || 'Enrolled').toLowerCase());
        if (!status) return { error: `Invalid status "${o.status}"` };
        const grade = M.grades.find((g) => g.toLowerCase() === String(o.grade).toLowerCase()) || o.grade || '';
        return { record: { name: o.name, gender: /^m/i.test(o.gender) ? 'Male' : 'Female', age: Number(o.age) || '', program, location: loc.id, grade, status, father: o.father, mother: o.mother, mobile: String(o.mobile || '').replace(/\D/g, '').slice(-10), aadhaarLast4: '', community: '', enrolledOn: Util.today(), remarks: 'Imported' } };
      },
    },
  });

  function renderStrip() {
    const rows = page ? page.table.filtered() : Auth.scoped('beneficiaries');
    const el = document.getElementById('status-strip');
    const total = rows.length || 1;
    const counts = STATUSES.map((s, i) => ({ s, n: rows.filter((r) => r.status === s).length, c: `var(--series-${i + 1})` }));
    const active = page && page.table.state.f.status;
    el.innerHTML = `<div class="head"><strong>Status distribution</strong><span class="muted" style="font-size:12.5px">for current search &amp; filters · click a status to filter</span></div>
      <div class="bar" role="img" aria-label="Status distribution">${counts.filter((x) => x.n).map((x) => `<span style="width:${(x.n / total) * 100}%;background:${x.c}" title="${x.s}: ${x.n}"></span>`).join('')}</div>
      <div class="legend">${counts.map((x) => `<button data-s="${x.s}" class="${active === x.s ? 'on' : ''}"><i style="background:${x.c}"></i>${x.s} <b>${Util.num(x.n)}</b> <span class="muted">${Util.pct(x.n, rows.length)}</span></button>`).join('')}</div>`;
    el.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => page.table.setFilter('status', active === b.dataset.s ? '' : b.dataset.s)));
  }
  renderStrip();

  function bulkStatus(ids, t) {
    const f = UI.form([{ key: 'status', label: 'New status', type: 'select', options: STATUSES, required: true, span: 2 }, { key: 'remarks', label: 'Remarks (optional)', type: 'textarea', span: 2 }]);
    UI.modal({ title: `Change status of ${ids.length} beneficiaries`, size: 'sm', body: f.el, buttons: [{ label: 'Cancel' }, { label: 'Apply', cls: 'btn-primary', onClick: (api) => {
      if (!f.validate()) return;
      const { status, remarks } = f.values();
      ids.forEach((id) => { const r = Store.get('beneficiaries', id); r.status = status; if (remarks) r.remarks = remarks; });
      Store.save(); Store.log('Updated', 'beneficiaries', `${ids.length} records`, `Bulk status → ${status}`);
      api.close(); t.state.sel.clear(); t.refresh(); UI.toast(`${ids.length} beneficiaries updated`);
    } }] });
  }

  // deep links: ?id=BEN0001, ?status=Dropout, ?program=AGP
  ['status', 'program', 'location'].forEach((k) => Util.qs(k) && page.table.setFilter(k, Util.qs(k)));
  const id = Util.qs('id'); if (id) { const r = Store.get('beneficiaries', id); r && Auth.inScope(r) && page.openDetail(r); }
})();
