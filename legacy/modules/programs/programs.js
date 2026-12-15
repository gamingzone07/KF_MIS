/* Programs module — program registry with indicator configuration */
(function () {
  if (!App.init('programs')) return;
  const { esc, icon } = { esc: Util.esc, icon: UI.icon };
  const can = (a) => Auth.can('programs', a);
  const grid = document.getElementById('programs');
  const actions = document.getElementById('page-actions');

  const stats = (p) => {
    const bens = Store.all('beneficiaries').filter((b) => b.program === p.id);
    const acts = Store.all('activities').filter((a) => a.program === p.id);
    const countKeys = p.indicators.filter((i) => i.kind === 'count').map((i) => i.key);
    return {
      bens: bens.length, active: bens.filter((b) => b.status === 'Enrolled' || b.status === 'Re-enrolled').length,
      locs: Store.all('schools').filter((s) => s.program === p.id).length,
      entries: acts.length, activities: Util.sum(acts, (a) => Util.sum(countKeys, (k) => a.values[k])),
      funding: Util.sum(Store.all('grants').filter((g) => g.program === p.id && g.status === 'Active'), (g) => g.amount),
      acts,
    };
  };

  function render() {
    const list = Auth.programs();
    grid.innerHTML = list.map((p) => {
      const s = stats(p);
      return `<article class="card program-card">
        <div class="band" style="background:var(--series-${p.slot})"></div>
        <div class="pc-head"><div><div class="code">${esc(p.id)}</div><h2>${esc(p.name)}</h2><div class="full">${esc(p.full)}</div></div>${UI.badge(p.status)}</div>
        <p class="desc">${esc(p.description)}</p>
        <div class="pc-stats">
          <div><b>${Util.num(s.active)}</b><span>Active beneficiaries</span></div>
          <div><b>${Util.num(s.locs)}</b><span>${p.locationType === 'School' ? 'Schools' : 'Centres'}</span></div>
          <div><b>${Util.num(s.activities)}</b><span>Activities</span></div>
          <div><b>${Auth.can('donors') ? Util.moneyShort(s.funding) : p.indicators.length}</b><span>${Auth.can('donors') ? 'Active funding' : 'Indicators'}</span></div>
        </div>
        <div class="pc-meta"><span>${icon('user')}${esc(p.lead)}</span><span>${icon('calendar')}${Util.date(p.start)} – ${Util.date(p.end)}</span><span>${icon('users')}${p.facilitators.length} facilitators</span></div>
        <div class="pc-foot">
          <button class="btn btn-sm" data-a="view" data-id="${p.id}">${icon('eye')}View</button>
          <span class="spacer"></span>
          ${can('edit') ? `<button class="btn btn-sm btn-ghost" data-a="edit" data-id="${p.id}">${icon('edit')}Edit</button>` : ''}
          ${can('delete') ? `<button class="btn btn-sm btn-ghost" data-a="delete" data-id="${p.id}" aria-label="Delete ${esc(p.name)}">${icon('trash')}</button>` : ''}
        </div></article>`;
    }).join('') + (can('create') ? `<button class="add-card" data-a="new">${icon('plus')}<span>Add a new program</span></button>` : '');
  }
  grid.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const p = b.dataset.id && Store.program(b.dataset.id);
    ({ view: () => detail(p), edit: () => openForm(p), delete: () => del(p), new: () => openForm() })[b.dataset.a]();
  });

  // header actions
  const cols = [
    { label: 'Code', value: (p) => p.id }, { label: 'Program', value: (p) => p.name }, { label: 'Full name', value: (p) => p.full }, { label: 'Lead', value: (p) => p.lead },
    { label: 'Start', value: (p) => p.start }, { label: 'End', value: (p) => p.end }, { label: 'Status', value: (p) => p.status },
    { label: 'Locations', value: (p) => stats(p).locs }, { label: 'Beneficiaries', value: (p) => stats(p).bens }, { label: 'Activities', value: (p) => stats(p).activities }, { label: 'Indicators', value: (p) => p.indicators.length },
  ];
  if (can('export')) UI.exportButton(actions, {
    onExcel: () => Export.excel('Programs', [
      { name: 'Programs', columns: cols, rows: Auth.programs() },
      { name: 'Indicators', title: 'Program indicators', columns: [{ label: 'Program', value: (r) => r.p }, { label: 'Indicator', value: (r) => r.label }, { label: 'Type', value: (r) => r.kind }, { label: 'Total to date', value: (r) => r.total }], rows: Auth.programs().flatMap((p) => { const a = stats(p).acts; return p.indicators.map((i) => ({ p: p.name, ...i, total: Util.sum(a, (x) => x.values[i.key]) })); }) },
    ]),
    onPdf: () => Export.pdf({ title: 'Program Portfolio', subtitle: `${Auth.programs().length} programs`, columns: cols, rows: Auth.programs(), orientation: 'landscape', filename: 'Programs' }),
  });
  if (can('create')) { const b = Util.h(`<button class="btn btn-primary">${icon('plus')}Add Program</button>`); b.addEventListener('click', () => openForm()); actions.appendChild(b); }

  function detail(p) {
    const s = stats(p);
    const months = Util.fyMonths();
    const countKeys = p.indicators.filter((i) => i.kind === 'count').map((i) => i.key);
    const monthly = months.map((m) => Util.sum(s.acts.filter((a) => a.date.startsWith(m)), (a) => Util.sum(countKeys, (k) => a.values[k])));
    const body = Util.h(`<div>
      <div style="margin-bottom:14px">${UI.badge(p.status)} <span class="chip">${esc(p.id)}</span> <span class="chip">${esc(p.district)}</span></div>
      <p class="secondary" style="margin-bottom:16px">${esc(p.description)}</p>
      <div class="kpis" style="grid-template-columns:repeat(2,1fr)">
        <div class="card kpi"><div class="kpi-label">Beneficiaries</div><div class="kpi-value">${Util.num(s.bens)}</div><div class="kpi-meta">${Util.num(s.active)} active</div></div>
        <div class="card kpi"><div class="kpi-label">Activities conducted</div><div class="kpi-value">${Util.num(s.activities)}</div><div class="kpi-meta">${s.entries} entries · ${s.locs} locations</div></div></div>
      <div class="detail-section"><h3>Monthly activities (FY 2026-27)</h3><div class="chart-box short"><canvas></canvas></div></div>
      <div class="detail-section"><h3>Indicators</h3><table class="table compact"><thead><tr><th>Indicator</th><th>Type</th><th class="num">Total to date</th></tr></thead>
        <tbody>${p.indicators.map((i) => `<tr><td>${esc(i.label)}</td><td><span class="chip">${i.kind === 'count' ? 'Count' : 'Metric'}</span></td><td class="num">${Util.num(Util.sum(s.acts, (a) => a.values[i.key]))}</td></tr>`).join('')}</tbody></table></div>
      <div class="detail-section"><h3>Team</h3><dl class="dl"><dt>Program lead</dt><dd>${esc(p.lead)}</dd><dt>Facilitators</dt><dd><div class="chips">${p.facilitators.map((f) => `<span class="chip">${esc(f)}</span>`).join('')}</div></dd><dt>Duration</dt><dd>${Util.date(p.start)} – ${Util.date(p.end)}</dd><dt>Location type</dt><dd>${esc(p.locationType)}</dd></dl></div>
    </div>`);
    const btns = [{ label: 'Close' }];
    if (can('edit')) btns.push({ label: 'Edit', cls: 'btn-primary', icon: 'edit', onClick: (api) => { api.close(); openForm(p); } });
    UI.drawer({ title: p.name, subtitle: esc(p.full), body, buttons: btns });
    if (window.Chart) Charts.make(body.querySelector('canvas'), () => ({ type: 'bar', data: { labels: months.map(Util.monthLabel), datasets: [{ label: 'Activities', data: monthly, backgroundColor: Charts.series(p.slot) }] } }));
  }

  function openForm(p) {
    const isEdit = !!p;
    const users = Store.all('users').filter((u) => ['super_admin', 'program_manager', 'me_officer'].includes(u.role)).map((u) => u.name);
    const f = UI.form([
      { type: 'section', label: 'Program' },
      { key: 'id', label: 'Program code', required: true, disabled: isEdit, placeholder: 'e.g. WASH', pattern: '^[A-Z]{2,6}$', patternMsg: '2–6 capital letters.', validate: (v) => (!isEdit && Store.program(v) ? 'This code is already in use.' : '') },
      { key: 'name', label: 'Short name', required: true, placeholder: 'e.g. WASH in Schools' },
      { key: 'full', label: 'Full name', required: true, span: 2 },
      { key: 'description', label: 'Description', type: 'textarea', span: 2, rows: 2 },
      { key: 'lead', label: 'Program lead', type: 'select', options: users, required: true },
      { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Planned', 'On hold', 'Closed'], required: true },
      { key: 'start', label: 'Start date', type: 'date', required: true },
      { key: 'end', label: 'End date', type: 'date', required: true, validate: (v, all) => (v && all.start && v < all.start ? 'End date must be after start date.' : '') },
      { key: 'district', label: 'District', required: true },
      { key: 'locationType', label: 'Works through', type: 'radio', options: ['School', 'Community Centre'], required: true },
      { key: 'facilitators', label: 'Facilitators', span: 2, required: true, help: 'Comma-separated names, e.g. Meera Nair, Sara Thompson' },
    ], isEdit ? { ...p, facilitators: p.facilitators.join(', ') } : { status: 'Active', district: 'New Delhi', locationType: 'School', start: Util.today() });

    // indicator editor
    let inds = isEdit ? p.indicators.map((i) => ({ ...i })) : [{ key: '', label: '', kind: 'count' }];
    const ed = Util.h('<div class="ind-editor"><div class="form-section" style="margin-bottom:12px">Monthly indicators</div><div class="ind-head"><span>Indicator label</span><span>Type</span><span></span></div><div class="rows"></div><button type="button" class="btn btn-sm">' + icon('plus') + 'Add indicator</button><div class="field-error" style="display:block;margin-top:6px"></div></div>');
    const rowsEl = ed.querySelector('.rows');
    const paint = () => {
      rowsEl.innerHTML = inds.map((i, n) => `<div class="ind-row" data-n="${n}"><input class="input input-sm" data-f="label" value="${esc(i.label)}" placeholder="e.g. Library Session" aria-label="Indicator label">
        <select class="select input-sm" data-f="kind" aria-label="Type"><option value="count" ${i.kind === 'count' ? 'selected' : ''}>Count</option><option value="metric" ${i.kind === 'metric' ? 'selected' : ''}>Metric</option></select>
        <button type="button" class="btn btn-ghost btn-icon btn-sm" data-rm aria-label="Remove">${icon('x')}</button></div>`).join('');
    };
    paint();
    rowsEl.addEventListener('input', (e) => { const r = e.target.closest('.ind-row'); if (r) inds[+r.dataset.n][e.target.dataset.f] = e.target.value; });
    rowsEl.addEventListener('change', (e) => { const r = e.target.closest('.ind-row'); if (r) inds[+r.dataset.n][e.target.dataset.f] = e.target.value; });
    rowsEl.addEventListener('click', (e) => { if (e.target.closest('[data-rm]')) { inds.splice(+e.target.closest('.ind-row').dataset.n, 1); paint(); } });
    ed.querySelector('.btn').addEventListener('click', () => { inds.push({ key: '', label: '', kind: 'count' }); paint(); rowsEl.lastElementChild.querySelector('input').focus(); });
    f.el.appendChild(ed);

    UI.modal({
      title: isEdit ? `Edit ${p.name}` : 'Add program', subtitle: 'Indicators become the monthly entry fields in Field Activities.', size: 'lg', body: f.el,
      buttons: [{ label: 'Cancel' }, { label: isEdit ? 'Save changes' : 'Create program', cls: 'btn-primary', icon: 'check', onClick: (api) => {
        const okForm = f.validate();
        const clean = inds.filter((i) => i.label.trim());
        const errEl = ed.querySelector('.field-error');
        errEl.textContent = clean.length ? '' : 'Add at least one indicator.';
        if (!okForm || !clean.length) return;
        const v = f.values();
        const used = new Set();
        clean.forEach((i) => { if (!i.key) { let k = i.label.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 12) || 'ind'; let n = 1; while (used.has(k) || clean.some((x) => x !== i && x.key === k)) k = k.slice(0, 10) + ++n; i.key = k; } used.add(i.key); i.label = i.label.trim(); });
        const rec = { name: v.name, full: v.full, description: v.description || '', lead: v.lead, status: v.status, start: v.start, end: v.end, district: v.district, locationType: v.locationType, facilitators: v.facilitators.split(',').map((x) => x.trim()).filter(Boolean), indicators: clean };
        if (isEdit) { Store.update('programs', p.id, rec, rec.name); UI.toast('Program updated'); }
        else {
          const usedSlots = Store.all('programs').map((x) => x.slot); const slot = [1, 2, 3, 4, 5, 6, 7, 8].find((s) => !usedSlots.includes(s)) || 8;
          Store.data.programs.push({ id: v.id, slot, ...rec }); Store.save(); Store.log('Created', 'programs', v.id, rec.name); UI.toast('Program created');
        }
        api.close(); render();
      } }],
    });
  }

  async function del(p) {
    const s = stats(p);
    if (s.bens || s.entries || s.locs) return UI.toast(`${p.name} has ${s.bens} beneficiaries, ${s.locs} locations and ${s.entries} activity entries. Close the program instead of deleting.`, 'error');
    if (!(await UI.confirm({ title: 'Delete program?', message: `<strong>${esc(p.name)}</strong> and its indicator configuration will be removed.` }))) return;
    Store.remove('programs', p.id, p.name); render(); UI.toast('Program deleted');
  }

  render();
  const id = Util.qs('id'); if (id && Store.program(id)) detail(Store.program(id));
})();
