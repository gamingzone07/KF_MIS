/* Session Reflections module */
(function () {
  if (!App.init('reflections')) return;
  const { esc } = Util;
  const M = Store.data.masters;
  const CONDITIONS = M.conditions;
  const YN = ['Yes', 'No'];
  const me = Auth.user();
  const RAMP = ['#cde2fb', '#9ec5f4', '#6da7ec', '#3987e5', '#256abf', '#184f95'];

  const fields = (v) => {
    const p = Store.program(v.program);
    const isAgp = v.program === 'AGP';
    return [
      { type: 'section', label: 'Session' },
      { key: 'date', label: 'Session date', type: 'date', required: true, max: Util.today() },
      { key: 'program', label: 'Program', type: 'select', options: UI.programOptions(), required: true, rerender: true, onChange: (vals) => (vals.location = '') },
      { key: 'location', label: isAgp ? 'Village / Centre' : 'School', type: 'select', options: () => UI.locationOptions(v.program), required: true, disabled: !p },
      { key: 'facilitator', label: 'Facilitator', type: 'select', options: p ? p.facilitators : [], required: true, disabled: !p },
      { key: 'agenda', label: 'Agenda', type: 'select', options: M.agendas, required: true },
      { key: 'activity', label: 'Activity conducted', type: 'select', options: M.activityTypes, required: true },
      { type: 'section', label: 'Attendance' },
      { key: 'students', label: 'No. of students present', type: 'number', min: 0, max: 500, required: true },
      { key: 'grades', label: 'Classes covered', placeholder: 'e.g. Class 3–5' },
      { key: 'hmPresent', label: isAgp ? 'Group leader present?' : 'Head teacher present?', type: 'radio', options: YN, required: true },
      { key: 'nodalPresent', label: isAgp ? 'Coordinator present?' : 'Class teacher present?', type: 'radio', options: YN, required: true },
      { type: 'section', label: isAgp ? 'Community centre' : v.program === 'DIG' ? 'Computer lab' : 'Library' },
      { key: 'condition', label: isAgp ? 'Centre condition' : v.program === 'DIG' ? 'Lab condition' : 'Library condition', type: 'radio', options: CONDITIONS, required: true },
      { key: 'booksArranged', label: 'Materials well organised?', type: 'radio', options: ['Yes', 'Partial', 'No'] },
      { key: 'lendingActive', label: isAgp ? 'Home visits done?' : 'Resources in regular use?', type: 'radio', options: YN },
      { key: 'followUp', label: 'Needs follow-up?', type: 'radio', options: YN },
      { type: 'section', label: 'Reflection' },
      { key: 'happened', label: 'What happened in the session', type: 'textarea', span: 2, required: true, rows: 3 },
      { key: 'quote', label: isAgp ? 'Community leader feedback' : 'Head teacher feedback', type: 'textarea', span: 2, rows: 2 },
    ];
  };

  const columns = [
    { key: 'date', label: 'Date', render: (r) => `<strong>${Util.date(r.date)}</strong><span class="cell-sub">${esc(r.id)}</span>` },
    { key: 'program', label: 'Program', render: (r) => UI.programChip(r.program), value: (r) => (Store.program(r.program) || {}).name },
    { key: 'location', label: 'School / Centre', value: (r) => Store.locationName(r.location), render: (r) => `${esc(Store.locationName(r.location))}<span class="cell-sub">${esc(r.facilitator)}</span>` },
    { key: 'agenda', label: 'Agenda', render: (r) => `${esc(r.agenda)}<span class="cell-sub">${esc(r.activity)}</span>` },
    { key: 'students', label: 'Students', align: 'num', value: (r) => Number(r.students) || 0 },
    { key: 'condition', label: 'Condition', render: (r) => UI.badge(r.condition) },
    { key: 'happened', label: 'What happened', sortable: false, render: (r) => `<div class="snippet" title="${esc(r.happened)}">${esc(r.happened)}</div>` },
    { key: 'followUp', label: 'Follow-up', render: (r) => (r.followUp === 'Yes' ? '<span class="badge warn">Needed</span>' : '<span class="muted">—</span>') },
  ];
  const exportColumns = [
    { label: 'ID', value: (r) => r.id }, { label: 'Date', value: (r) => r.date }, { label: 'Program', value: (r) => (Store.program(r.program) || {}).name }, { label: 'School / Centre', value: (r) => Store.locationName(r.location) },
    { label: 'Facilitator', value: (r) => r.facilitator }, { label: 'Agenda', value: (r) => r.agenda }, { label: 'Activity Conducted', value: (r) => r.activity },
    { label: 'Head Teacher Present', value: (r) => r.hmPresent }, { label: 'Class Teacher Present', value: (r) => r.nodalPresent }, { label: 'Students Present', value: (r) => r.students },
    { label: 'Classes Covered', value: (r) => r.grades }, { label: 'Condition', value: (r) => r.condition }, { label: 'Materials Organised', value: (r) => r.booksArranged },
    { label: 'Resources in Use', value: (r) => r.lendingActive }, { label: 'What Happened', value: (r) => r.happened }, { label: 'Feedback', value: (r) => r.quote }, { label: 'Follow-up', value: (r) => r.followUp },
  ];

  let page = null;
  page = UI.crud({
    module: 'reflections', collection: 'reflections', entity: 'Reflection', entityPlural: 'Reflections', idPrefix: 'REF',
    columns, exportColumns, fields, formSize: 'lg', exportName: 'Session Reflections', dateFilter: { key: 'date', label: 'Date' },
    pdfColumns: exportColumns.filter((c) => ['Date', 'Program', 'School / Centre', 'Facilitator', 'Agenda', 'Students Present', 'Condition', 'What Happened'].includes(c.label)),
    titleOf: (r) => `${Store.locationName(r.location)} · ${Util.date(r.date)}`, defaultSort: { key: 'date', dir: 'desc' },
    searchPlaceholder: 'Search notes, quotes, schools…',
    searchKeys: (r) => `${r.id} ${Store.locationName(r.location)} ${r.facilitator} ${r.happened} ${r.quote} ${r.agenda}`,
    filters: [
      { key: 'program', label: 'Program', options: UI.programOptions() },
      { key: 'agenda', label: 'Agenda', options: M.agendas },
      { key: 'condition', label: 'Condition', options: CONDITIONS },
      { key: 'followUp', label: 'Follow-up', options: YN },
    ],
    defaults: () => {
      const pid = Auth.programIds().length === 1 ? Auth.programIds()[0] : '';
      const p = Store.program(pid);
      return { date: Util.today(), program: pid, facilitator: p && p.facilitators.includes(me.name) ? me.name : '', hmPresent: 'Yes', nodalPresent: 'Yes', condition: 'Good', booksArranged: 'Yes', lendingActive: 'Yes', followUp: 'No' };
    },
    statsMount: '#stats',
    stats: (rows) => {
      const avg = rows.length ? Math.round(Util.sum(rows, (r) => r.students) / rows.length) : 0;
      return [
        { label: 'Sessions logged', value: Util.num(rows.length), meta: `${Util.uniq(rows.map((r) => r.location)).length} locations visited`, icon: 'reflections' },
        { label: 'Avg. attendance', value: Util.num(avg), meta: `${Util.num(Util.sum(rows, (r) => r.students))} student-sessions`, icon: 'users' },
        { label: 'Head teacher present', value: Util.pct(rows.filter((r) => r.hmPresent === 'Yes').length, rows.length), meta: 'of sessions', icon: 'user' },
        { label: 'Good or better', value: Util.pct(rows.filter((r) => r.condition === 'Good' || r.condition === 'Excellent').length, rows.length), meta: `${rows.filter((r) => r.followUp === 'Yes').length} flagged for follow-up`, icon: 'checkCircle' },
      ];
    },
    onRefresh: () => { renderConditions(); renderVoices(); },
    rowActionsExtra: (r) => (Auth.can('reflections', 'edit') && r.followUp === 'Yes' ? [{ icon: 'check', title: 'Mark follow-up done', onClick: (row) => { Store.update('reflections', row.id, { followUp: 'No' }, 'Follow-up closed'); page.refresh(); UI.toast('Follow-up closed'); } }] : []),
    detail: (r) => `<div style="margin-bottom:14px">${UI.programChip(r.program)} ${UI.badge(r.condition)} ${r.followUp === 'Yes' ? '<span class="badge warn">Follow-up needed</span>' : ''}</div>
      <dl class="dl"><dt>Date</dt><dd>${Util.date(r.date)}</dd><dt>School / Centre</dt><dd>${esc(Store.locationName(r.location))}</dd><dt>Facilitator</dt><dd>${esc(r.facilitator)}</dd>
      <dt>Agenda</dt><dd>${esc(r.agenda)}</dd><dt>Activity</dt><dd>${esc(r.activity)}</dd><dt>Students present</dt><dd>${esc(r.students)} · ${esc(r.grades || '')}</dd>
      <dt>Head teacher present</dt><dd>${esc(r.hmPresent)}</dd><dt>Class teacher present</dt><dd>${esc(r.nodalPresent)}</dd><dt>Materials organised</dt><dd>${esc(r.booksArranged || '—')}</dd><dt>Resources in use</dt><dd>${esc(r.lendingActive || '—')}</dd></dl>
      <div class="detail-section"><h3>What happened</h3><p>${esc(r.happened)}</p></div>
      ${r.quote ? `<div class="detail-section"><h3>Feedback</h3><div class="quote">“${esc(r.quote)}”</div></div>` : ''}`,
  });

  // Condition matrix — program × condition, shaded by share (one-hue sequential ramp)
  function renderConditions() {
    const rows = page ? page.table.filtered() : Auth.scoped('reflections');
    const el = document.getElementById('conditions');
    const progs = Auth.programs();
    el.innerHTML = `<div class="card-head"><div><h2>Facility condition by program</h2><div class="sub">Share of sessions per rating · current filters</div></div></div>
      <div class="card-body"><div class="cond-grid"><span></span>${CONDITIONS.map((c) => `<span class="h">${c}</span>`).join('')}
      ${progs.map((p) => {
        const pr = rows.filter((r) => r.program === p.id);
        return `<span class="rl">${esc(p.name)}</span>${CONDITIONS.map((c) => {
          const n = pr.filter((r) => r.condition === c).length; const share = pr.length ? n / pr.length : 0;
          const step = Math.min(RAMP.length - 1, Math.floor(share * RAMP.length * 1.4));
          return `<span class="c" style="background:${n ? RAMP[step] : 'var(--surface-3)'};color:${step >= 3 ? '#fff' : '#0d366b'}" title="${esc(p.name)} · ${c}: ${n} sessions (${Math.round(share * 100)}%)">${n ? Math.round(share * 100) + '%' : '<span class="muted">–</span>'}</span>`;
        }).join('')}`;
      }).join('')}</div></div>`;
  }
  function renderVoices() {
    const rows = (page ? page.table.filtered() : Auth.scoped('reflections')).filter((r) => r.quote).slice(0, 6);
    document.getElementById('voices').innerHTML = `<div class="card-head"><div><h2>Voices from the field</h2><div class="sub">Latest feedback from teachers and community leaders</div></div></div>
      <div class="card-body"><div class="voices">${rows.length ? rows.map((r) => `<div class="voice"><div class="quote">“${esc(r.quote)}”</div><small>${esc(Store.locationName(r.location))} · ${esc(r.facilitator)} · ${Util.date(r.date)}</small></div>`).join('') : '<p class="muted">No quotes for the current filters.</p>'}</div></div>`;
  }
  renderConditions(); renderVoices();

  ['program', 'followUp', 'condition'].forEach((k) => Util.qs(k) && page.table.setFilter(k, Util.qs(k)));
  const id = Util.qs('id'); if (id) { const r = Store.get('reflections', id); r && page.openDetail(r); }
})();
