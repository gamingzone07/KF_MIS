/* Dashboard module — KPIs, charts and tables across programs the user can see */
(function () {
  if (!App.init('dashboard')) return;
  const { esc, icon } = { esc: Util.esc, icon: UI.icon };
  const me = Auth.user();
  const STATUSES = ['Enrolled', 'Re-enrolled', 'Dropout', 'Migrated', 'Passed Out'];
  const DEFAULT_RANGE = { preset: 'fy' };
  const state = { program: Util.qs('program') || '', range: { ...DEFAULT_RANGE }, block: '' };

  /* ---------- greeting ---------- */
  const h = new Date().getHours();
  document.getElementById('greeting').textContent = `Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}, ${me.name.split(' ')[0]}`;

  /* ---------- filters ---------- */
  const fp = document.getElementById('f-program'), fb = document.getElementById('f-block');
  const progs = Auth.programs();
  fp.innerHTML = (progs.length > 1 ? '<option value="">All programs</option>' : '') + progs.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  if (progs.length === 1) state.program = progs[0].id;
  fp.value = state.program;
  const paintBlocks = () => {
    const blocks = Util.uniq(Auth.scoped('schools').filter((s) => !state.program || s.program === state.program).map((s) => s.block)).sort();
    if (!blocks.includes(state.block)) state.block = '';
    fb.innerHTML = '<option value="">All blocks</option>' + blocks.map((b) => `<option ${b === state.block ? 'selected' : ''}>${esc(b)}</option>`).join('');
  };
  paintBlocks();
  fp.addEventListener('change', () => { state.program = fp.value; paintBlocks(); update(); });
  const picker = UI.dateRange(document.getElementById('f-range'), { value: state.range, label: 'Period', onChange: (sel) => { state.range = sel; update(); } });
  fb.addEventListener('change', () => { state.block = fb.value; update(); });
  document.getElementById('f-reset').addEventListener('click', () => { state.program = progs.length === 1 ? progs[0].id : ''; state.range = { ...DEFAULT_RANGE }; picker.set(state.range, false); state.block = ''; fp.value = state.program; paintBlocks(); update(); });

  /* ---------- data selectors ---------- */
  const countTotal = (a) => { const p = Store.program(a.program); return p ? Util.sum(p.indicators.filter((i) => i.kind === 'count'), (i) => a.values[i.key]) : 0; };
  function scope() {
    const ps = state.program ? progs.filter((p) => p.id === state.program) : progs;
    const pids = ps.map((p) => p.id);
    const locs = Auth.scoped('schools').filter((s) => pids.includes(s.program) && (!state.block || s.block === state.block));
    const locIds = new Set(locs.map((l) => l.id));
    const inLoc = (r) => pids.includes(r.program) && locIds.has(r.location);
    const R = DateRange.resolve(state.range);
    const inRange = (r) => DateRange.contains(R, r.date);
    const bens = Auth.scoped('beneficiaries').filter(inLoc);
    const actsAll = Auth.scoped('activities').filter(inLoc);
    const reflAll = Auth.scoped('reflections').filter(inLoc);
    // concrete window for the trend chart ("All time" / open ends fall back to the data's own dates)
    const win = DateRange.clamp(R, [...actsAll.map((a) => a.date), ...reflAll.map((r) => r.date)]);
    return { R, win, ps, pids, locs, bens, actsAll, reflAll, acts: actsAll.filter(inRange), refl: reflAll.filter(inRange), newBens: bens.filter((b) => DateRange.contains(R, b.enrolledOn)) };
  }
  const periodLabel = () => S.R.text;

  /* ---------- KPIs ---------- */
  function kpis(S) {
    const active = S.bens.filter((b) => b.status === 'Enrolled' || b.status === 'Re-enrolled').length;
    const drop = S.bens.filter((b) => b.status === 'Dropout').length;
    const re = S.bens.filter((b) => b.status === 'Re-enrolled').length;
    const total = Util.sum(S.acts, countTotal);
    // compare with the same-length period just before the selected one
    let delta = '';
    const prevR = DateRange.previous(S.R);
    if (prevR) {
      const prev = Util.sum(S.actsAll.filter((a) => DateRange.contains(prevR, a.date)), countTotal);
      if (prev) { const d = Math.round(((total - prev) / prev) * 100); delta = `<span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}%</span> vs previous period`; }
      else if (total) delta = 'no activity in previous period';
    }
    const visited = new Set([...S.acts.map((a) => a.location), ...S.refl.map((r) => r.location)]).size;
    const avgAtt = S.refl.length ? Math.round(Util.sum(S.refl, (r) => r.students) / S.refl.length) : 0;
    const list = [
      { label: 'Active beneficiaries', value: Util.num(active), meta: `of ${Util.num(S.bens.length)} registered · ${S.newBens.length} enrolled in period`, icon: 'beneficiaries' },
      { label: 'Dropout rate', value: Util.pct(drop, S.bens.length), meta: `${drop} dropouts · ${re} re-enrolled`, icon: 'alert' },
      { label: 'Schools & centres', value: Util.num(S.locs.length), meta: `${S.locs.filter((l) => l.status === 'Active').length} active · ${visited} visited in period`, icon: 'schools' },
      { label: 'Activities conducted', value: Util.num(total), meta: `${S.acts.length} entries${delta ? ' · ' + delta : ''}`, icon: 'activities' },
      { label: 'Sessions reflected', value: Util.num(S.refl.length), meta: `avg. ${avgAtt} students per session`, icon: 'reflections' },
    ];
    if (Auth.can('donors')) {
      const g = Store.all('grants').filter((x) => x.status === 'Active' && S.pids.includes(x.program));
      list.push({ label: 'Fund utilisation', value: Util.pct(Util.sum(g, (x) => x.utilised), Util.sum(g, (x) => x.received)), meta: `${Util.moneyShort(Util.sum(g, (x) => x.utilised))} of ${Util.moneyShort(Util.sum(g, (x) => x.received))} received`, icon: 'rupee' });
    } else {
      list.push({ label: 'Entries verified', value: Util.pct(S.acts.filter((a) => a.status === 'Verified').length, S.acts.length), meta: `${S.acts.filter((a) => a.status === 'Submitted').length} awaiting verification`, icon: 'checkCircle' });
    }
    document.getElementById('kpis').innerHTML = UI.kpiTiles(list);
    return list;
  }

  /* ---------- charts ---------- */
  let S = scope();
  const bucketsNow = () => DateRange.buckets(S.win);
  const trendRows = () => bucketsNow().list.map((b) => { const row = { month: b.label }; S.ps.forEach((p) => (row[p.id] = Util.sum(S.actsAll.filter((a) => a.program === p.id && a.date >= b.from && a.date <= b.to), countTotal))); return row; });
  const unitWord = () => ({ day: 'day', week: 'week', month: 'month' })[bucketsNow().unit];
  const statusRows = () => STATUSES.map((s) => ({ status: s, n: S.bens.filter((b) => b.status === s).length }));
  const indicatorRows = () => {
    if (S.ps.length === 1) { const p = S.ps[0]; return p.indicators.filter((i) => i.kind === 'count').map((i) => ({ label: i.label, n: Util.sum(S.acts, (a) => a.values[i.key]), color: Charts.series(p.slot) })).sort((a, b) => b.n - a.n); }
    return S.ps.map((p) => ({ label: p.name, n: Util.sum(S.acts.filter((a) => a.program === p.id), countTotal), color: Charts.series(p.slot) }));
  };
  const facRows = () => { const g = Util.groupBy(S.acts, (a) => a.facilitator); return Object.entries(g).map(([f, a]) => ({ label: f, n: Util.sum(a, countTotal), entries: a.length })).sort((a, b) => b.n - a.n).slice(0, 10); };

  const charts = {};
  if (window.Chart) {
    charts.trend = Charts.card('#c-trend', {
      title: 'Activities over time by program', sub: () => `Sum of activity counts per ${unitWord()} · ${esc(S.R.preset === 'all' ? 'All time' : S.R.span)}`, height: 'tall',
      build: () => ({ type: 'line', data: { labels: trendRows().map((r) => r.month), datasets: S.ps.map((p) => ({ label: p.name, data: trendRows().map((r) => r[p.id]), borderColor: Charts.series(p.slot), backgroundColor: Charts.series(p.slot) })) } }),
      table: () => ({ columns: [{ key: 'month', label: ({ day: 'Day', week: 'Week', month: 'Month' })[bucketsNow().unit] }, ...S.ps.map((p) => ({ key: p.id, label: p.name, num: true }))], rows: trendRows() }),
    });
    charts.status = Charts.card('#c-status', {
      title: 'Beneficiary status', sub: 'Current status of all registered beneficiaries (not date-filtered)', height: 'tall',
      build: () => ({ type: 'bar', horizontal: true, data: { labels: STATUSES, datasets: [{ label: 'Beneficiaries', data: statusRows().map((r) => r.n), backgroundColor: Charts.css('--brand') }] } }),
      table: () => ({ columns: [{ key: 'status', label: 'Status' }, { key: 'n', label: 'Beneficiaries', num: true }], rows: statusRows() }),
    });
    charts.indicators = Charts.card('#c-indicators', {
      title: 'Activity breakdown', sub: () => `Indicator totals · ${esc(S.R.text)}`, height: 'tall',
      build: () => { const r = indicatorRows(); return { type: 'bar', horizontal: true, data: { labels: r.map((x) => x.label.length > 30 ? x.label.slice(0, 29) + '…' : x.label), datasets: [{ label: 'Total', data: r.map((x) => x.n), backgroundColor: r.map((x) => x.color) }] } }; },
      table: () => ({ columns: [{ key: 'label', label: 'Indicator / Program' }, { key: 'n', label: 'Total', num: true }], rows: indicatorRows() }),
    });
    charts.fac = Charts.card('#c-facilitators', {
      title: 'Top facilitators', sub: () => `Activities conducted · ${esc(S.R.text)}`, height: 'tall',
      build: () => { const r = facRows(); return { type: 'bar', horizontal: true, data: { labels: r.map((x) => x.label), datasets: [{ label: 'Activities', data: r.map((x) => x.n), backgroundColor: Charts.css('--brand') }] } }; },
      table: () => ({ columns: [{ key: 'label', label: 'Facilitator' }, { key: 'entries', label: 'Entries', num: true }, { key: 'n', label: 'Activities', num: true }], rows: facRows() }),
    });
  } else {
    ['#c-trend', '#c-status', '#c-indicators', '#c-facilitators'].forEach((s) => (document.querySelector(s).innerHTML = '<div class="card empty">Charts need an internet connection to load Chart.js.</div>'));
  }

  /* ---------- location table ---------- */
  const locRows = () => {
    const today = Util.today();
    return S.locs.map((l) => {
      const b = S.bens.filter((x) => x.location === l.id);
      const reg = b.length, drop = b.filter((x) => x.status === 'Dropout').length;
      const last = S.reflAll.filter((r) => r.location === l.id).map((r) => r.date).sort().pop() || '';
      return { id: l.id, name: l.name, program: l.program, block: l.block, active: b.filter((x) => x.status === 'Enrolled' || x.status === 'Re-enrolled').length, reg, drop, rate: reg ? drop / reg : 0, acts: Util.sum(S.acts.filter((a) => a.location === l.id), countTotal), last, stale: !last || (new Date(today) - new Date(last)) / 864e5 > 30 };
    });
  };
  const locTable = new UI.DataTable('#loc-table', {
    rows: locRows, pageSize: 8, defaultSort: { key: 'acts', dir: 'desc' }, searchPlaceholder: 'Search locations…',
    onRowClick: Auth.can('schools') ? (r) => (location.href = `../schools/schools.html?id=${r.id}`) : null,
    columns: [
      { key: 'name', label: 'School / Centre', render: (r) => `<strong>${esc(r.name)}</strong><span class="cell-sub">${esc(r.block)}</span>` },
      { key: 'program', label: 'Program', render: (r) => UI.programChip(r.program) },
      { key: 'active', label: 'Active', align: 'num' },
      { key: 'drop', label: 'Dropouts', align: 'num' },
      { key: 'rate', label: 'Dropout rate', align: 'num', render: (r) => (r.reg ? `<span class="rate ${r.rate >= 0.25 ? 'high' : ''}">${Math.round(r.rate * 100)}%</span>` : '<span class="muted">—</span>') },
      { key: 'acts', label: 'Activities', align: 'num', render: (r) => Util.num(r.acts) },
      { key: 'last', label: 'Last visit', render: (r) => (r.last ? `<span style="white-space:nowrap">${Util.date(r.last)}</span>${r.stale ? ' <span class="badge warn plain">30+ days</span>' : ''}` : '<span class="badge warn plain">Never</span>') },
    ],
  });

  /* ---------- needs attention ---------- */
  function attention() {
    const items = [];
    const sub = S.actsAll.filter((a) => a.status === 'Submitted').length;
    const draft = S.actsAll.filter((a) => a.status === 'Draft').length;
    if (Auth.can('activities')) {
      items.push({ tone: 'info', ic: 'activities', t: 'Awaiting verification', s: 'Submitted activity entries', n: sub, href: '../activities/activities.html?status=Submitted' });
      if (draft) items.push({ tone: 'warn', ic: 'edit', t: 'Draft entries', s: 'Saved but not submitted', n: draft, href: '../activities/activities.html?status=Draft' });
    }
    const lr = locRows();
    const high = lr.filter((r) => r.reg >= 4 && r.rate >= 0.25).length;
    if (Auth.can('beneficiaries')) items.push({ tone: 'bad', ic: 'alert', t: 'High-dropout centres', s: '25%+ of registered have dropped out', n: high, href: '../beneficiaries/beneficiaries.html?status=Dropout' });
    items.push({ tone: 'warn', ic: 'pin', t: 'Not visited in 30 days', s: 'No session reflection logged', n: lr.filter((r) => r.stale).length, href: Auth.can('schools') ? '../schools/schools.html' : '#' });
    if (Auth.can('reflections')) items.push({ tone: 'warn', ic: 'reflections', t: 'Follow-ups pending', s: 'Flagged in session reflections', n: S.reflAll.filter((r) => r.followUp === 'Yes').length, href: '../reflections/reflections.html?followUp=Yes' });
    if (Auth.can('donors')) {
      const due = Store.all('grants').filter((g) => g.status === 'Active' && g.nextReport && (new Date(g.nextReport) - new Date()) / 864e5 <= 30).length;
      items.push({ tone: 'info', ic: 'donors', t: 'Donor reports due', s: 'Within the next 30 days', n: due, href: '../donors/donors.html?tab=grants' });
    }
    document.getElementById('attention').innerHTML = `<div class="card-head"><div><h2>Needs attention</h2><div class="sub">Items to act on across your programs</div></div></div>
      <div class="card-body"><ul class="attn-list">${items.map((i) => `<li><a href="${i.href}"><span class="ai ${i.tone}">${icon(i.ic)}</span><span><strong>${esc(i.t)}</strong><small>${esc(i.s)}</small></span><span class="n">${i.n}</span></a></li>`).join('')}</ul></div>`;
  }

  /* ---------- recent reflections ---------- */
  function recent() {
    const el = document.getElementById('recent');
    if (!Auth.can('reflections')) { el.classList.add('hidden'); return; }
    const rows = S.refl.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    el.innerHTML = `<div class="card-head"><div><h2>Latest from the field</h2><div class="sub">Most recent session reflections · ${periodLabel()}</div></div><a class="btn btn-sm" href="../reflections/reflections.html">View all</a></div>
      <div class="card-body"><div class="recent-grid">${rows.map((r) => `<a class="recent-item" href="../reflections/reflections.html?id=${r.id}" style="text-decoration:none;color:inherit"><div class="top"><strong>${esc(Store.locationName(r.location))}</strong>${UI.badge(r.condition)}</div><p>${esc(r.happened)}</p><small>${esc(r.facilitator)} · ${Util.date(r.date)} · ${r.students} students</small></a>`).join('') || '<p class="muted">No reflections in this period.</p>'}</div></div>`;
  }

  /* ---------- update ---------- */
  function update() {
    S = scope();
    const scopeText = state.program ? Store.program(state.program).full : progs.length === Store.all('programs').length ? 'all programs' : progs.map((p) => p.name).join(', ');
    document.getElementById('greeting-sub').textContent = `Here's how ${scopeText}${state.block ? ` in ${state.block}` : ''} ${state.program ? 'is' : 'are'} doing · ${periodLabel()}`;
    kpis(S);
    Object.values(charts).forEach((c) => c.update());
    locTable.refresh(); attention(); recent();
  }
  update();

  /* ---------- export ---------- */
  const actions = document.getElementById('page-actions');
  if (Auth.can('dashboard', 'export')) {
    UI.exportButton(actions, {
      label: 'Export dashboard',
      onExcel: () => {
        const k = kpis(S);
        const tr = trendRows();
        Export.excel(`Dashboard ${periodLabel()}`, [
          { name: 'Summary', title: `Dashboard summary — ${periodLabel()}`, columns: [{ label: 'Indicator', value: (r) => r.label }, { label: 'Value', value: (r) => String(r.value).replace(/<[^>]+>/g, '') }, { label: 'Notes', value: (r) => String(r.meta).replace(/<[^>]+>/g, '') }], rows: k },
          { name: 'Monthly trend', columns: [{ label: 'Month', value: (r) => r.month }, ...S.ps.map((p) => ({ label: p.name, value: (r) => r[p.id] }))], rows: tr },
          { name: 'Beneficiary status', columns: [{ label: 'Status', value: (r) => r.status }, { label: 'Beneficiaries', value: (r) => r.n }], rows: statusRows() },
          { name: 'Activity breakdown', columns: [{ label: 'Indicator / Program', value: (r) => r.label }, { label: 'Total', value: (r) => r.n }], rows: indicatorRows() },
          { name: 'Facilitators', columns: [{ label: 'Facilitator', value: (r) => r.label }, { label: 'Entries', value: (r) => r.entries }, { label: 'Activities', value: (r) => r.n }], rows: facRows() },
          { name: 'Location summary', columns: [{ label: 'School / Centre', value: (r) => r.name }, { label: 'Program', value: (r) => Store.program(r.program).name }, { label: 'Block', value: (r) => r.block }, { label: 'Registered', value: (r) => r.reg }, { label: 'Active', value: (r) => r.active }, { label: 'Dropouts', value: (r) => r.drop }, { label: 'Dropout rate %', value: (r) => Math.round(r.rate * 100) }, { label: 'Activities', value: (r) => r.acts }, { label: 'Last visit', value: (r) => r.last }], rows: locTable.filtered() },
        ]);
        Store.log('Exported', 'dashboard', '—', `Dashboard Excel (${periodLabel()})`);
      },
      onPdf: () => {
        const k = kpis(S);
        const sections = [{ heading: 'Key indicators', kpis: k.map((x) => ({ label: x.label, value: String(x.value) })) }];
        if (charts.trend && charts.trend.image()) sections.push({ heading: 'Monthly activities by program', image: charts.trend.image(), ratio: charts.trend.ratio() });
        sections.push({ heading: 'Monthly trend (table)', columns: [{ label: 'Month', value: (r) => r.month }, ...S.ps.map((p) => ({ label: p.name, value: (r) => Util.num(r[p.id]) }))], rows: trendRows() });
        sections.push({ heading: 'Activity breakdown', columns: [{ label: 'Indicator / Program', value: (r) => r.label }, { label: 'Total', value: (r) => Util.num(r.n) }], rows: indicatorRows() });
        sections.push({ heading: 'Top facilitators', columns: [{ label: 'Facilitator', value: (r) => r.label }, { label: 'Entries', value: (r) => r.entries }, { label: 'Activities', value: (r) => Util.num(r.n) }], rows: facRows() });
        sections.push({ heading: 'Location summary', columns: [{ label: 'School / Centre', value: (r) => r.name }, { label: 'Program', value: (r) => Store.program(r.program).name }, { label: 'Active', value: (r) => r.active }, { label: 'Dropouts', value: (r) => r.drop }, { label: 'Dropout %', value: (r) => (r.reg ? Math.round(r.rate * 100) + '%' : '—') }, { label: 'Activities', value: (r) => r.acts }, { label: 'Last visit', value: (r) => Util.date(r.last) }], rows: locTable.filtered() });
        Export.pdf({ title: 'Program Dashboard', subtitle: `${state.program ? Store.program(state.program).full : 'All programs'}${state.block ? ' · ' + state.block : ''} · ${periodLabel()}`, sections, filename: 'Dashboard' });
        Store.log('Exported', 'dashboard', '—', `Dashboard PDF (${periodLabel()})`);
      },
      onPrint: () => window.print(),
    });
  }
  if (Auth.can('reports')) actions.appendChild(Util.h(`<a class="btn btn-primary" href="../reports/reports.html">${icon('reports')}Reports</a>`));
})();
