/* Field Activities module — monthly indicator entry with verification workflow */
(function () {
  if (!App.init('activities')) return;
  const { esc } = Util;
  const STATUSES = ['Draft', 'Submitted', 'Verified'];
  const role = Auth.role();
  const me = Auth.user();
  // Verification is a supervisory step — reserved for admin, program and M&E roles
  const canVerify = Auth.can('activities', 'edit') && ['super_admin', 'program_manager', 'me_officer'].includes(role.id);

  const countTotal = (r) => { const p = Store.program(r.program); if (!p) return 0; return Util.sum(p.indicators.filter((i) => i.kind === 'count'), (i) => r.values[i.key]); };
  const topIndicators = (r, n = 3) => {
    const p = Store.program(r.program); if (!p) return '';
    return p.indicators.map((i) => ({ l: i.label, v: r.values[i.key] || 0, k: i.kind })).filter((x) => x.v).sort((a, b) => (a.k === b.k ? b.v - a.v : a.k === 'count' ? -1 : 1)).slice(0, n)
      .map((x) => `<span class="chip">${esc(x.l.replace(/\s*\(.*\)/, ''))} <b>${Util.num(x.v)}</b></span>`).join('');
  };

  const fields = (v) => {
    const p = Store.program(v.program);
    return [
      { type: 'section', label: 'Visit details' },
      { key: 'date', label: 'Activity date', type: 'date', required: true, max: Util.today() },
      { key: 'program', label: 'Program', type: 'select', options: UI.programOptions(), required: true, rerender: true, onChange: (vals) => { vals.location = ''; vals.facilitator = Auth.programIds().length === 1 ? me.name : ''; } },
      { key: 'location', label: p ? (p.locationType === 'School' ? 'School' : 'Village / Centre') : 'School / Centre', type: 'select', options: () => UI.locationOptions(v.program), required: true, disabled: !p, placeholder: p ? 'Select…' : 'Select a program first' },
      { key: 'facilitator', label: 'Facilitator', type: 'select', options: p ? p.facilitators : [], required: true, disabled: !p },
      ...(p ? [{ type: 'section', label: `${p.name} indicators — enter counts for this visit` }, ...p.indicators.map((i) => ({ key: 'ind_' + i.key, label: i.label, type: 'number', min: 0, max: i.kind === 'metric' ? 100000 : 1000, placeholder: '0', help: i.kind === 'metric' ? 'Reading metric (not counted in activity totals)' : '' }))] : []),
      { type: 'section', label: 'Submission' },
      { key: 'status', label: 'Status', type: 'radio', options: canVerify ? STATUSES : ['Draft', 'Submitted'], required: true, help: canVerify ? '' : 'Entries are verified by the M&E team after submission.' },
      { key: 'remarks', label: 'Remarks', type: 'textarea', span: 2, placeholder: 'Anything notable — support received, attendance, challenges…' },
    ];
  };

  const columns = [
    { key: 'date', label: 'Date', render: (r) => `<strong>${Util.date(r.date)}</strong><span class="cell-sub">${esc(r.id)}</span>` },
    { key: 'program', label: 'Program', render: (r) => UI.programChip(r.program), value: (r) => (Store.program(r.program) || {}).name },
    { key: 'location', label: 'School / Centre', value: (r) => Store.locationName(r.location) },
    { key: 'facilitator', label: 'Facilitator', render: (r) => UI.who(r.facilitator) },
    { key: 'summary', label: 'Highlights', sortable: false, render: (r) => `<div class="ind-summary">${topIndicators(r) || '<span class="muted">No activity counts</span>'}</div>`, value: (r) => '', export: false },
    { key: 'total', label: 'Activities', align: 'num', value: countTotal, render: (r) => Util.num(countTotal(r)) },
    { key: 'status', label: 'Status', render: (r) => UI.badge(r.status) },
  ];

  // Export: one column per indicator across all programs in scope — one row per entry
  const exportColumns = () => {
    const cols = [
      { label: 'ID', value: (r) => r.id }, { label: 'Date', value: (r) => r.date }, { label: 'Month', value: (r) => Util.MONTHS_FULL[+r.date.slice(5, 7) - 1] }, { label: 'Year', value: (r) => r.date.slice(0, 4) },
      { label: 'Program', value: (r) => (Store.program(r.program) || {}).name }, { label: 'School / Centre', value: (r) => Store.locationName(r.location) }, { label: 'Facilitator', value: (r) => r.facilitator },
    ];
    Auth.programs().forEach((p) => p.indicators.forEach((i) => cols.push({ label: `${p.id} – ${i.label}`, value: (r) => (r.program === p.id ? r.values[i.key] || 0 : '') })));
    cols.push({ label: 'Total Activities', value: countTotal }, { label: 'Status', value: (r) => r.status }, { label: 'Remarks', value: (r) => r.remarks });
    return cols;
  };

  let page = null;
  page = UI.crud({
    module: 'activities', collection: 'activities', entity: 'Activity Entry', entityPlural: 'Activity Entries', idPrefix: 'ACT',
    columns, exportColumns, fields, dateFilter: { key: 'date', label: 'Date' },
    pdfColumns: [
      { label: 'ID', value: (r) => r.id }, { label: 'Date', value: (r) => Util.date(r.date) }, { label: 'Program', value: (r) => (Store.program(r.program) || {}).name },
      { label: 'School / Centre', value: (r) => Store.locationName(r.location) }, { label: 'Facilitator', value: (r) => r.facilitator },
      { label: 'Activities', value: countTotal }, { label: 'Status', value: (r) => r.status }, { label: 'Remarks', value: (r) => r.remarks },
    ], formSize: 'lg', exportName: 'Field Activities', pdfTitle: 'Field Activity Register',
    titleOf: (r) => `${Store.locationName(r.location)} · ${Util.date(r.date)}`, defaultSort: { key: 'date', dir: 'desc' },
    searchPlaceholder: 'Search by school, facilitator, remarks…',
    searchKeys: (r) => `${r.id} ${Store.locationName(r.location)} ${r.facilitator} ${r.remarks}`,
    filters: [
      { key: 'program', label: 'Program', options: UI.programOptions() },
      { key: 'facilitator', label: 'Facilitator', options: Util.uniq(Auth.programs().flatMap((p) => p.facilitators)).sort() },
      { key: 'status', label: 'Status', options: STATUSES },
    ],
    defaults: () => {
      const pid = Auth.programIds().length === 1 ? Auth.programIds()[0] : '';
      const p = Store.program(pid);
      return { date: Util.today(), program: pid, status: 'Submitted', facilitator: p && p.facilitators.includes(me.name) ? me.name : '' };
    },
    toForm: (r) => { const f = { ...r }; Object.entries(r.values || {}).forEach(([k, v]) => (f['ind_' + k] = v)); return f; },
    toRecord: (v, existing) => {
      const p = Store.program(v.program); const values = {};
      p.indicators.forEach((i) => (values[i.key] = Number(v['ind_' + i.key]) || 0));
      Object.keys(v).filter((k) => k.startsWith('ind_')).forEach((k) => delete v[k]);
      return { ...v, values, createdBy: existing ? existing.createdBy : me.name };
    },
    validate: (v) => {
      const p = Store.program(v.program);
      if (p && p.indicators.every((i) => !Number(v['ind_' + i.key]))) return 'Enter at least one indicator value.';
      return null;
    },
    canEdit: (r) => canVerify || r.status !== 'Verified',
    statsMount: '#stats',
    stats: (rows) => {
      const total = Util.sum(rows, countTotal);
      const verified = rows.filter((r) => r.status === 'Verified').length;
      const monthRows = rows.filter((r) => r.date.startsWith(Util.today().slice(0, 7)));
      return [
        { label: 'Entries logged', value: Util.num(rows.length), meta: `${Util.uniq(rows.map((r) => r.location)).length} locations covered`, icon: 'activities' },
        { label: 'Activities conducted', value: Util.num(total), meta: 'sum of count indicators', icon: 'trend' },
        { label: 'This month', value: Util.num(monthRows.length), meta: `${Util.num(Util.sum(monthRows, countTotal))} activities in ${Util.monthLabel(Util.today().slice(0, 7))}`, icon: 'calendar' },
        { label: 'Verified', value: Util.pct(verified, rows.length), meta: `${rows.length - verified} pending verification`, icon: 'checkCircle' },
      ];
    },
    onRefresh: () => renderWorkflow(),
    rowActionsExtra: (r) => {
      const a = [];
      if (canVerify && r.status === 'Submitted') a.push({ icon: 'check', title: 'Verify entry', onClick: (row) => setStatus([row.id], 'Verified') });
      if (Auth.can('activities', 'edit') && r.status === 'Draft') a.push({ icon: 'upload', title: 'Submit for verification', onClick: (row) => setStatus([row.id], 'Submitted') });
      return a;
    },
    bulkActions: canVerify ? [{ label: 'Verify selected', icon: 'check', onClick: (ids, t) => { setStatus(ids.filter((id) => Store.get('activities', id).status !== 'Verified'), 'Verified'); t.state.sel.clear(); t.refresh(); } }] : [],
    detail: (r) => {
      const p = Store.program(r.program);
      return `<div style="margin-bottom:14px">${UI.badge(r.status)} ${UI.programChip(r.program)}</div>
        <dl class="dl"><dt>Date</dt><dd>${Util.date(r.date)}</dd><dt>School / Centre</dt><dd>${esc(Store.locationName(r.location))}</dd><dt>Facilitator</dt><dd>${esc(r.facilitator)}</dd><dt>Entered by</dt><dd>${esc(r.createdBy || r.facilitator)}</dd></dl>
        <div class="detail-section"><h3>Indicators</h3><table class="table compact ind-table"><thead><tr><th>Indicator</th><th>Value</th></tr></thead><tbody>
          ${p.indicators.map((i) => `<tr><td>${esc(i.label)}${i.kind === 'metric' ? ' <span class="muted">(metric)</span>' : ''}</td><td class="num">${Util.num(r.values[i.key] || 0)}</td></tr>`).join('')}
          </tbody><tfoot><tr><td>Total activities</td><td class="num ind-total">${Util.num(countTotal(r))}</td></tr></tfoot></table></div>
        ${r.remarks ? `<div class="detail-section"><h3>Remarks</h3><div class="quote">${esc(r.remarks)}</div></div>` : ''}`;
    },
  });
  function setStatus(ids, status) {
    if (!ids.length) return UI.toast('Nothing to update.', 'info');
    ids.forEach((id) => Store.update('activities', id, { status }, `${Store.locationName(Store.get('activities', id).location)}`, status === 'Verified' ? 'Verified' : 'Submitted'));
    page.refresh(); UI.toast(`${ids.length} entr${ids.length === 1 ? 'y' : 'ies'} ${status.toLowerCase()}`);
  }

  function renderWorkflow() {
    const rows = Auth.scoped('activities');
    const cur = (page && page.table.state.f.status) || '';
    const el = document.getElementById('workflow');
    const steps = [['Draft', 'Saved, not yet submitted'], ['Submitted', 'Awaiting M&E verification'], ['Verified', 'Approved for reporting']];
    el.innerHTML = steps.map(([s, d]) => `<button class="wf-step ${cur === s ? 'on' : ''}" data-s="${s}"><span class="n">${rows.filter((r) => r.status === s).length}</span><span><strong>${s}</strong><span>${d}</span></span></button>`).join('');
    el.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => page.table.setFilter('status', cur === b.dataset.s ? '' : b.dataset.s)));
  }
  renderWorkflow();

  ['status', 'program', 'facilitator'].forEach((k) => Util.qs(k) && page.table.setFilter(k, Util.qs(k)));
  const id = Util.qs('id'); if (id) { const r = Store.get('activities', id); r && page.openDetail(r); }
})();
