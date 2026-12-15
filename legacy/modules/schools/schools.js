/* Schools & Centres module */
(function () {
  if (!App.init('schools')) return;
  const { esc } = Util;
  const TYPES = ['Primary School', 'Middle School', 'High School', 'Community Centre'];
  const LIB = ['Not started', 'Set up', 'Functional'];
  const M = Store.data.masters;

  const benCount = (id) => Store.all('beneficiaries').filter((b) => b.location === id).length;
  const actCount = (id) => Store.all('activities').filter((a) => a.location === id).length;
  const lastVisit = (id) => { const r = Store.all('reflections').filter((x) => x.location === id).map((x) => x.date).sort().pop(); return r || ''; };

  const fields = (v) => [
    { type: 'section', label: 'Identity' },
    { key: 'name', label: 'School / Centre name', required: true, placeholder: 'e.g. GMS Palam', span: 2 },
    { key: 'type', label: 'Type', type: 'select', options: TYPES, required: true, rerender: true },
    { key: 'program', label: 'Program', type: 'select', options: UI.programOptions(), required: true },
    { type: 'section', label: 'Location' },
    { key: 'village', label: 'Village / Panchayat', required: true },
    { key: 'block', label: 'Block', type: 'select', options: M.blocks, required: true },
    { key: 'district', label: 'District', required: true },
    { key: 'since', label: 'Program start date', type: 'date', max: Util.today() },
    { type: 'section', label: v.type === 'Community Centre' ? 'Coordinator' : 'Head teacher' },
    { key: 'head', label: v.type === 'Community Centre' ? 'Coordinator name' : 'Head teacher name', required: true },
    { key: 'contact', label: 'Contact number', type: 'tel', pattern: '^[6-9]\\d{9}$', patternMsg: 'Enter a 10-digit mobile number.', maxlength: 10 },
    { type: 'section', label: 'Infrastructure' },
    { key: 'students', label: v.type === 'Community Centre' ? 'Girls registered at centre' : 'Students enrolled in school', type: 'number', min: 0, max: 5000 },
    { key: 'library', label: 'Library status', type: 'select', options: LIB, required: true },
    { key: 'computerLab', label: 'Computer lab', type: 'radio', options: ['Yes', 'No'] },
    { key: 'status', label: 'Status', type: 'radio', options: ['Active', 'Inactive'], required: true },
  ];

  const columns = [
    { key: 'name', label: 'School / Centre', render: (r) => `<span class="loc-name"><strong>${esc(r.name)}</strong><small>${esc(r.id)} · ${esc(r.type)}</small></span>` },
    { key: 'program', label: 'Program', render: (r) => UI.programChip(r.program), value: (r) => (Store.program(r.program) || {}).name },
    { key: 'block', label: 'Block', render: (r) => `${esc(r.block)}<span class="cell-sub">${esc(r.village)}</span>` },
    { key: 'head', label: 'Head / Coordinator', render: (r) => `${esc(r.head)}<span class="cell-sub">${esc(r.contact || '')}</span>` },
    { key: 'students', label: 'Students', align: 'num', value: (r) => Number(r.students) || 0, render: (r) => Util.num(r.students) },
    { key: 'benef', label: 'Beneficiaries', align: 'num', value: (r) => benCount(r.id), render: (r) => Util.num(benCount(r.id)) },
    { key: 'library', label: 'Library', render: (r) => UI.badge(r.library) },
    { key: 'lastVisit', label: 'Last visit', value: (r) => lastVisit(r.id), render: (r) => (lastVisit(r.id) ? Util.date(lastVisit(r.id)) : '<span class="muted">No visits</span>') },
    { key: 'status', label: 'Status', render: (r) => UI.badge(r.status) },
  ];
  const exportColumns = [
    { label: 'Code', value: (r) => r.id }, { label: 'Name', value: (r) => r.name }, { label: 'Type', value: (r) => r.type }, { label: 'Program', value: (r) => (Store.program(r.program) || {}).name },
    { label: 'Village', value: (r) => r.village }, { label: 'Block', value: (r) => r.block }, { label: 'District', value: (r) => r.district }, { label: 'Head / Coordinator', value: (r) => r.head },
    { label: 'Contact', value: (r) => r.contact }, { label: 'Students', value: (r) => r.students }, { label: 'Beneficiaries', value: (r) => benCount(r.id) }, { label: 'Library', value: (r) => r.library },
    { label: 'Computer Lab', value: (r) => r.computerLab }, { label: 'Last Visit', value: (r) => lastVisit(r.id) }, { label: 'Status', value: (r) => r.status },
  ];

  let page = null;
  page = UI.crud({
    module: 'schools', collection: 'schools', entity: 'School / Centre', entityPlural: 'Schools & Centres', idPrefix: 'LOC', idWidth: 3,
    columns, exportColumns, fields, formSize: 'lg', exportName: 'Schools and Centres', dateFilter: { key: 'since', label: 'Joined' }, searchPlaceholder: 'Search by name, village, head master…',
    titleOf: (r) => r.name, defaultSort: { key: 'name', dir: 'asc' },
    searchKeys: (r) => `${r.id} ${r.name} ${r.village} ${r.block} ${r.head}`,
    filters: [
      { key: 'program', label: 'Program', options: UI.programOptions() },
      { key: 'type', label: 'Type', options: TYPES },
      { key: 'block', label: 'Block', options: M.blocks },
      { key: 'library', label: 'Library', options: LIB },
      { key: 'status', label: 'Status', options: ['Active', 'Inactive'] },
    ],
    defaults: () => ({ type: 'Primary School', district: 'South West Delhi', status: 'Active', library: 'Not started', computerLab: 'No', since: Util.today(), program: Auth.programIds().length === 1 ? Auth.programIds()[0] : '' }),
    validate: (v, ex) => (Store.all('schools').some((s) => s.id !== (ex && ex.id) && s.name.toLowerCase() === v.name.trim().toLowerCase() && s.program === v.program) ? { key: 'name', msg: 'A location with this name already exists in the program.' } : null),
    canDelete: (r) => (benCount(r.id) || actCount(r.id) ? `${r.name} has ${benCount(r.id)} beneficiaries and ${actCount(r.id)} activity entries linked. Mark it Inactive instead.` : true),
    statsMount: '#stats',
    stats: (rows) => [
      { label: 'Total locations', value: Util.num(rows.length), meta: `${rows.filter((r) => r.status === 'Active').length} active`, icon: 'schools' },
      { label: 'Schools', value: Util.num(rows.filter((r) => r.type !== 'Community Centre').length), meta: `${rows.filter((r) => r.type === 'Middle School').length} middle · ${rows.filter((r) => r.type === 'Primary School').length} primary`, icon: 'book' },
      { label: 'Community centres', value: Util.num(rows.filter((r) => r.type === 'Community Centre').length), meta: 'Adolescent girls program villages', icon: 'pin' },
      { label: 'Functional libraries', value: Util.num(rows.filter((r) => r.library === 'Functional').length), meta: `${Util.pct(rows.filter((r) => r.library === 'Functional').length, rows.length)} of locations`, icon: 'checkCircle' },
    ],
    onRefresh: () => renderBlocks(),
    detail: (r) => {
      const bens = Store.all('beneficiaries').filter((b) => b.location === r.id);
      const acts = Store.all('activities').filter((a) => a.location === r.id);
      const refl = Store.all('reflections').filter((x) => x.location === r.id).slice(0, 4);
      const drop = bens.filter((b) => b.status === 'Dropout').length;
      return `<div style="margin-bottom:14px">${UI.badge(r.status)} ${UI.programChip(r.program)} <span class="chip">${esc(r.type)}</span></div>
        <div class="kpis" style="grid-template-columns:repeat(3,1fr);margin-bottom:6px">
          <div class="card kpi"><div class="kpi-label">Beneficiaries</div><div class="kpi-value">${bens.length}</div><div class="kpi-meta">${drop} dropouts</div></div>
          <div class="card kpi"><div class="kpi-label">Activity entries</div><div class="kpi-value">${acts.length}</div><div class="kpi-meta">FY 2026-27</div></div>
          <div class="card kpi"><div class="kpi-label">Visits logged</div><div class="kpi-value">${Store.all('reflections').filter((x) => x.location === r.id).length}</div><div class="kpi-meta">reflections</div></div></div>
        <div class="detail-section"><h3>Details</h3><dl class="dl">
          <dt>Village</dt><dd>${esc(r.village)}</dd><dt>Block / District</dt><dd>${esc(r.block)}, ${esc(r.district)}</dd>
          <dt>${r.type === 'Community Centre' ? 'Coordinator' : 'Head Master'}</dt><dd>${esc(r.head)}</dd><dt>Contact</dt><dd>${r.contact ? `<a href="tel:${esc(r.contact)}">${esc(r.contact)}</a>` : '—'}</dd>
          <dt>Students</dt><dd>${Util.num(r.students)}</dd><dt>Library</dt><dd>${UI.badge(r.library)}</dd><dt>Computer lab</dt><dd>${esc(r.computerLab || 'No')}</dd><dt>In program since</dt><dd>${Util.date(r.since)}</dd></dl></div>
        <div class="detail-section"><h3>Recent visits</h3>${refl.length ? `<ul class="list-plain">${refl.map((x) => `<li><strong>${Util.date(x.date)}</strong> · ${esc(x.facilitator)} · ${esc(x.agenda)}<div class="muted" style="font-size:12.5px">${esc(x.happened)}</div></li>`).join('')}</ul>` : '<p class="muted">No session reflections logged yet.</p>'}</div>
        ${Auth.can('beneficiaries') ? `<div class="detail-section"><a class="btn btn-sm" href="../beneficiaries/beneficiaries.html?location=${esc(r.id)}">${UI.icon('beneficiaries')}View ${bens.length} beneficiaries</a></div>` : ''}`;
    },
  });

  function renderBlocks() {
    const blockSel = (page && page.table.state.f.block) || '';
    const rows = Auth.scoped('schools');
    const by = Util.groupBy(rows, (r) => r.block);
    const el = document.getElementById('blocks');
    el.innerHTML = Object.keys(by).sort().map((b) => `<button class="block-card ${blockSel === b ? 'on' : ''}" data-b="${esc(b)}"><strong>${esc(b)}</strong><b>${by[b].length}</b><span>${Util.num(Util.sum(by[b], (x) => benCount(x.id)))} beneficiaries</span></button>`).join('');
    el.querySelectorAll('[data-b]').forEach((btn) => btn.addEventListener('click', () => page.table.setFilter('block', blockSel === btn.dataset.b ? '' : btn.dataset.b)));
  }
  renderBlocks();

  ['program', 'type', 'block'].forEach((k) => Util.qs(k) && page.table.setFilter(k, Util.qs(k)));
  const id = Util.qs('id'); if (id) { const r = Store.get('schools', id); r && page.openDetail(r); }
})();
