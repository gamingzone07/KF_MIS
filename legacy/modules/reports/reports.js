/* Reports module — MIS report templates mirroring the program Excel dashboards */
(function () {
  if (!App.init('reports')) return;
  const { esc, icon } = { esc: Util.esc, icon: UI.icon };
  const progs = Auth.programs();
  const canExport = Auth.can('reports', 'export');
  const countTotal = (a) => { const p = Store.program(a.program); return p ? Util.sum(p.indicators.filter((i) => i.kind === 'count'), (i) => a.values[i.key]) : 0; };
  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);

  const f = { program: progs[0].id, range: { preset: 'fy' }, block: '', status: '' };
  let R = DateRange.resolve(f.range);

  /* ---------- shared selectors ---------- */
  const inRange = (d) => DateRange.contains(R, d);
  const pidList = (single) => (single || f.program ? [f.program] : progs.map((p) => p.id));
  const locs = (pids) => Auth.scoped('schools').filter((s) => pids.includes(s.program) && (!f.block || s.block === f.block));
  const within = (col, pids) => { const ids = new Set(locs(pids).map((l) => l.id)); return Auth.scoped(col).filter((r) => pids.includes(r.program) && ids.has(r.location)); };
  // calendar months covered by the selected range (open-ended ranges use the data's own dates)
  const rangeMonths = (acts) => {
    const w = DateRange.clamp(R, acts.map((a) => a.date));
    const out = []; const end = new Date(w.to + 'T00:00');
    for (let d = new Date(w.from.slice(0, 7) + '-01T00:00'); d <= end; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const key = DateRange.iso(d).slice(0, 7); const last = DateRange.iso(new Date(d.getFullYear(), d.getMonth() + 1, 0));
      out.push({ key, label: Util.monthLabel(key), from: key + '-01' < w.from ? w.from : key + '-01', to: last > w.to ? w.to : last });
    }
    return out;
  };

  /* ---------- report catalogue ---------- */
  const REPORTS = [
    {
      id: 'monthly', group: 'Program progress', title: 'Monthly Progress Report', desc: 'Indicator totals month by month for one program.', ic: 'calendar', single: true, filters: ['program', 'range', 'block'], totals: true,
      build() {
        const p = Store.program(f.program); const acts = within('activities', [p.id]); const ms = rangeMonths(acts);
        const columns = [{ key: 'label', label: 'Indicator' }, ...ms.map((m) => ({ key: m.key, label: m.label, num: true })), { key: 'total', label: 'Total', num: true }];
        const rows = p.indicators.map((i) => { const r = { label: i.label + (i.kind === 'metric' ? ' (metric)' : ''), kind: i.kind }; ms.forEach((m) => (r[m.key] = Util.sum(acts.filter((a) => a.date >= m.from && a.date <= m.to), (a) => a.values[i.key]))); r.total = Util.sum(ms, (m) => r[m.key]); return r; });
        return { columns, rows, totalsFilter: (r) => r.kind === 'count', totalsLabel: 'Total activities (count indicators)',
          chart: { type: 'bar', labels: ms.map((m) => m.label), datasets: [{ label: 'Activities', data: ms.map((m) => Util.sum(rows.filter((r) => r.kind === 'count'), (r) => r[m.key])), backgroundColor: Charts.series(p.slot) }] } };
      },
    },
    {
      id: 'location', group: 'Program progress', title: 'Village / School-wise Report', desc: 'Every indicator per school or centre.', ic: 'schools', single: true, filters: ['program', 'range', 'block'], totals: true,
      build() {
        const p = Store.program(f.program); const acts = within('activities', [p.id]).filter((a) => inRange(a.date));
        const inds = p.indicators.filter((i) => i.kind === 'count');
        const columns = [{ key: 'name', label: p.locationType === 'School' ? 'School' : 'Village / Centre' }, { key: 'block', label: 'Block' }, { key: 'entries', label: 'Entries', num: true }, ...inds.map((i) => ({ key: i.key, label: i.label, num: true })), { key: 'total', label: 'Total', num: true }];
        const rows = locs([p.id]).map((l) => { const a = acts.filter((x) => x.location === l.id); const r = { name: l.name, block: l.block, entries: a.length }; inds.forEach((i) => (r[i.key] = Util.sum(a, (x) => x.values[i.key]))); r.total = Util.sum(inds, (i) => r[i.key]); return r; }).sort((a, b) => b.total - a.total);
        const top = rows.slice(0, 12);
        return { columns, rows, chart: { type: 'bar', horizontal: true, labels: top.map((r) => r.name), datasets: [{ label: 'Activities', data: top.map((r) => r.total), backgroundColor: Charts.series(p.slot) }] } };
      },
    },
    {
      id: 'facilitator', group: 'Program progress', title: 'Facilitator-wise Report', desc: 'Indicator totals per facilitator.', ic: 'users', single: true, filters: ['program', 'range', 'block'], totals: true,
      build() {
        const p = Store.program(f.program); const acts = within('activities', [p.id]).filter((a) => inRange(a.date));
        const inds = p.indicators.filter((i) => i.kind === 'count');
        const refl = within('reflections', [p.id]).filter((r) => inRange(r.date));
        const columns = [{ key: 'name', label: 'Facilitator' }, { key: 'entries', label: 'Entries', num: true }, { key: 'sessions', label: 'Sessions reflected', num: true }, ...inds.map((i) => ({ key: i.key, label: i.label, num: true })), { key: 'total', label: 'Total', num: true }];
        const names = Util.uniq([...p.facilitators, ...acts.map((a) => a.facilitator)]);
        const rows = names.map((n) => { const a = acts.filter((x) => x.facilitator === n); const r = { name: n, entries: a.length, sessions: refl.filter((x) => x.facilitator === n).length }; inds.forEach((i) => (r[i.key] = Util.sum(a, (x) => x.values[i.key]))); r.total = Util.sum(inds, (i) => r[i.key]); return r; }).sort((a, b) => b.total - a.total);
        return { columns, rows, chart: { type: 'bar', horizontal: true, labels: rows.map((r) => r.name), datasets: [{ label: 'Activities', data: rows.map((r) => r.total), backgroundColor: Charts.series(p.slot) }] } };
      },
    },
    {
      id: 'programs', group: 'Program progress', title: 'Program Summary', desc: 'One line per program — reach, retention, activity and funding.', ic: 'programs', filters: ['range', 'block'], totals: true,
      build() {
        const columns = [{ key: 'name', label: 'Program' }, { key: 'locs', label: 'Locations', num: true }, { key: 'reg', label: 'Registered', num: true }, { key: 'active', label: 'Active', num: true }, { key: 'drop', label: 'Dropouts', num: true }, { key: 'acts', label: 'Activities', num: true }, { key: 'sessions', label: 'Sessions', num: true }, { key: 'att', label: 'Avg. attendance', num: true, noTotal: true }];
        if (Auth.can('donors')) columns.push({ key: 'fund', label: 'Active funding (INR)', num: true });
        const rows = progs.map((p) => {
          const b = within('beneficiaries', [p.id]); const a = within('activities', [p.id]).filter((x) => inRange(x.date)); const r = within('reflections', [p.id]).filter((x) => inRange(x.date));
          return { name: p.name, locs: locs([p.id]).length, reg: b.length, active: b.filter((x) => x.status === 'Enrolled' || x.status === 'Re-enrolled').length, drop: b.filter((x) => x.status === 'Dropout').length, acts: Util.sum(a, countTotal), sessions: r.length, att: r.length ? Math.round(Util.sum(r, (x) => x.students) / r.length) : 0, fund: Util.sum(Store.all('grants').filter((g) => g.program === p.id && g.status === 'Active'), (g) => g.amount), slot: p.slot };
        });
        return { columns, rows, chart: { type: 'bar', labels: rows.map((r) => r.name), datasets: [{ label: 'Activities', data: rows.map((r) => r.acts), backgroundColor: rows.map((r) => Charts.series(r.slot)) }] } };
      },
    },
    {
      id: 'enrolment', group: 'Beneficiaries', title: 'Centre Enrolment Status', desc: 'Registered, dropouts, migration and enrolment rates per centre.', ic: 'beneficiaries', filters: ['programAll', 'block'], totals: true,
      build() {
        const pids = pidList(); const bens = within('beneficiaries', pids);
        const columns = [{ key: 'name', label: 'Centre / School' }, { key: 'program', label: 'Program' }, { key: 'reg', label: 'Registered', num: true }, { key: 'enrolled', label: 'Enrolled', num: true }, { key: 'drop', label: 'Dropouts', num: true }, { key: 'mig', label: 'Migrated', num: true }, { key: 'passed', label: 'Passed out', num: true }, { key: 'dropRate', label: 'Dropout rate %', num: true, noTotal: true }, { key: 'migRate', label: 'Migration rate %', num: true, noTotal: true }, { key: 'enrRate', label: 'Enrolment rate %', num: true, noTotal: true }];
        const rows = locs(pids).map((l) => { const b = bens.filter((x) => x.location === l.id); const reg = b.length; const enrolled = b.filter((x) => x.status === 'Enrolled' || x.status === 'Re-enrolled').length; const drop = b.filter((x) => x.status === 'Dropout').length; const mig = b.filter((x) => x.status === 'Migrated').length;
          return { name: l.name, program: Store.program(l.program).name, reg, enrolled, drop, mig, passed: b.filter((x) => x.status === 'Passed Out').length, dropRate: pct(drop, reg), migRate: pct(mig, reg), enrRate: pct(enrolled, reg) }; }).filter((r) => r.reg).sort((a, b) => b.dropRate - a.dropRate);
        const top = rows.slice(0, 12);
        return { columns, rows, chart: { type: 'bar', horizontal: true, stacked: true, labels: top.map((r) => r.name), datasets: [{ label: 'Enrolled', data: top.map((r) => r.enrolled), backgroundColor: Charts.series(1) }, { label: 'Dropouts', data: top.map((r) => r.drop), backgroundColor: Charts.series(2) }, { label: 'Migrated', data: top.map((r) => r.mig), backgroundColor: Charts.series(3) }] }, chartSub: 'Top 12 centres by dropout rate' };
      },
    },
    {
      id: 'dropouts', group: 'Beneficiaries', title: 'Village-wise Dropout List', desc: 'Every dropout with family contact — for home-visit planning.', ic: 'alert', filters: ['programAll', 'block'],
      build() {
        const pids = pidList(); const rows = within('beneficiaries', pids).filter((b) => b.status === 'Dropout').map((b) => ({ centre: Store.locationName(b.location), block: (Store.location(b.location) || {}).block, name: b.name, grade: b.grade, age: b.age, father: b.father, mother: b.mother, mobile: b.mobile, remarks: b.remarks })).sort((a, b) => a.centre.localeCompare(b.centre) || a.name.localeCompare(b.name));
        return { columns: [{ key: 'centre', label: 'Village / Centre' }, { key: 'block', label: 'Block' }, { key: 'name', label: 'Student name' }, { key: 'grade', label: 'Class' }, { key: 'age', label: 'Age', num: true }, { key: 'father', label: "Father's name" }, { key: 'mother', label: "Mother's name" }, { key: 'mobile', label: 'Mobile' }, { key: 'remarks', label: 'Remarks' }], rows };
      },
    },
    {
      id: 'classwise', group: 'Beneficiaries', title: 'Class-wise Beneficiary List', desc: 'Students grouped by class.', ic: 'book', filters: ['programAll', 'block', 'status'],
      build() {
        const pids = pidList(); const grades = Store.data.masters.grades;
        const rows = within('beneficiaries', pids).filter((b) => !f.status || b.status === f.status).map((b) => ({ grade: b.grade, name: b.name, centre: Store.locationName(b.location), status: b.status, age: b.age, father: b.father, mobile: b.mobile })).sort((a, b) => grades.indexOf(a.grade) - grades.indexOf(b.grade) || a.centre.localeCompare(b.centre));
        const byGrade = grades.map((g) => ({ g, n: rows.filter((r) => r.grade === g).length })).filter((x) => x.n);
        return { columns: [{ key: 'grade', label: 'Class' }, { key: 'name', label: 'Student name' }, { key: 'centre', label: 'Village / Centre' }, { key: 'status', label: 'Status' }, { key: 'age', label: 'Age', num: true }, { key: 'father', label: "Father's name" }, { key: 'mobile', label: 'Mobile' }], rows,
          chart: { type: 'bar', labels: byGrade.map((x) => x.g), datasets: [{ label: 'Students', data: byGrade.map((x) => x.n), backgroundColor: Charts.css('--brand') }] } };
      },
    },
    {
      id: 'reflection', group: 'Quality', title: 'Session Reflection Summary', desc: 'Visits, attendance, head-teacher presence and facility condition per location.', ic: 'reflections', filters: ['programAll', 'range', 'block'], totals: true,
      build() {
        const pids = pidList(); const refl = within('reflections', pids).filter((r) => inRange(r.date));
        const rows = locs(pids).map((l) => { const r = refl.filter((x) => x.location === l.id); const n = r.length;
          return { name: l.name, program: Store.program(l.program).name, sessions: n, students: Util.sum(r, (x) => x.students), avg: n ? Math.round(Util.sum(r, (x) => x.students) / n) : 0, hm: pct(r.filter((x) => x.hmPresent === 'Yes').length, n), good: pct(r.filter((x) => x.condition === 'Good' || x.condition === 'Excellent').length, n), follow: r.filter((x) => x.followUp === 'Yes').length, last: r.map((x) => x.date).sort().pop() || '' }; }).sort((a, b) => b.sessions - a.sessions);
        return { columns: [{ key: 'name', label: 'School / Centre' }, { key: 'program', label: 'Program' }, { key: 'sessions', label: 'Sessions', num: true }, { key: 'students', label: 'Student-sessions', num: true }, { key: 'avg', label: 'Avg. attendance', num: true, noTotal: true }, { key: 'hm', label: 'Head teacher present %', num: true, noTotal: true }, { key: 'good', label: 'Good+ condition %', num: true, noTotal: true }, { key: 'follow', label: 'Follow-ups', num: true }, { key: 'last', label: 'Last visit', fmt: Util.date }], rows };
      },
    },
    {
      id: 'grants', group: 'Finance', title: 'Grant Utilisation Report', desc: 'Sanctioned, received, utilised and balance per grant.', ic: 'rupee', requires: 'donors', filters: ['programAll'], totals: true,
      build() {
        const pids = pidList();
        const rows = Store.all('grants').filter((g) => pids.includes(g.program) && g.status !== 'Proposal').map((g) => ({ title: g.title, donor: (Store.get('donors', g.donor) || {}).name, program: Store.program(g.program).name, status: g.status, amount: g.amount, received: g.received, utilised: g.utilised, balance: g.received - g.utilised, util: pct(g.utilised, g.received) }));
        return { columns: [{ key: 'title', label: 'Grant' }, { key: 'donor', label: 'Donor' }, { key: 'program', label: 'Program' }, { key: 'status', label: 'Status' }, { key: 'amount', label: 'Sanctioned (INR)', num: true }, { key: 'received', label: 'Received (INR)', num: true }, { key: 'utilised', label: 'Utilised (INR)', num: true }, { key: 'balance', label: 'Balance (INR)', num: true }, { key: 'util', label: 'Utilisation %', num: true, noTotal: true }], rows,
          chart: { type: 'bar', horizontal: true, labels: rows.map((r) => (r.title.length > 26 ? r.title.slice(0, 25) + '…' : r.title)), datasets: [{ label: 'Received', data: rows.map((r) => r.received), backgroundColor: Charts.series(1) }, { label: 'Utilised', data: rows.map((r) => r.utilised), backgroundColor: Charts.series(2) }] } };
      },
    },
  ].filter((r) => !r.requires || Auth.can(r.requires));

  let current = REPORTS.find((r) => r.id === Util.qs('r')) || REPORTS[0];
  let result = null; let chart = null;

  /* ---------- report list ---------- */
  const listEl = document.getElementById('report-list');
  function renderList() {
    let g = '';
    listEl.innerHTML = REPORTS.map((r) => { const head = r.group !== g ? `<div class="grp">${esc((g = r.group))}</div>` : ''; return `${head}<button class="report-item ${r === current ? 'on' : ''}" data-id="${r.id}">${icon(r.ic)}<span><strong>${esc(r.title)}</strong><span>${esc(r.desc)}</span></span></button>`; }).join('');
  }
  listEl.addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (!b) return; current = REPORTS.find((r) => r.id === b.dataset.id); renderList(); renderFilters(); run(); });

  /* ---------- filters ---------- */
  const filtEl = document.getElementById('report-filters');
  function renderFilters() {
    const has = (k) => current.filters.includes(k);
    if (current.single && !f.program) f.program = progs[0].id;
    const blocks = Util.uniq(Auth.scoped('schools').filter((s) => !f.program || s.program === f.program).map((s) => s.block)).sort();
    if (!blocks.includes(f.block)) f.block = '';
    const sel = (id, label, opts, val) => `<div class="field"><label for="${id}">${label}</label><select class="select" id="${id}">${opts.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(val) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>`;
    filtEl.innerHTML = `<div class="rf-head"><div><h2>${esc(current.title)}</h2><p>${esc(current.desc)}</p></div>
      <div class="rf-actions">${canExport ? `<button class="btn" data-x="excel">${icon('excel')}Excel</button><button class="btn" data-x="pdf">${icon('pdf')}PDF</button>` : ''}<button class="btn" data-x="print">${icon('printer')}Print</button></div></div>
      <div class="rf-row">
        ${has('program') ? sel('rf-program', 'Program', progs.map((p) => ({ value: p.id, label: p.name })), f.program) : ''}
        ${has('programAll') ? sel('rf-program', 'Program', [...(progs.length > 1 ? [{ value: '', label: 'All programs' }] : []), ...progs.map((p) => ({ value: p.id, label: p.name }))], f.program) : ''}
        ${has('range') ? '<div class="field rf-range"><label>Period</label><span id="rf-range"></span></div>' : ''}
        ${has('block') ? sel('rf-block', 'Block', [{ value: '', label: 'All blocks' }, ...blocks.map((b) => ({ value: b, label: b }))], f.block) : ''}
        ${has('status') ? sel('rf-status', 'Status', [{ value: '', label: 'All statuses' }, ...['Enrolled', 'Re-enrolled', 'Dropout', 'Migrated', 'Passed Out'].map((s) => ({ value: s, label: s }))], f.status) : ''}
      </div>`;
    if (has('range')) UI.dateRange(document.getElementById('rf-range'), { value: f.range, label: 'Period', onChange: (s) => { f.range = s; R = DateRange.resolve(s); run(); } });
  }
  filtEl.addEventListener('change', (e) => {
    const map = { 'rf-program': 'program', 'rf-block': 'block', 'rf-status': 'status' };
    const k = map[e.target.id]; if (!k) return;
    f[k] = e.target.value;
    renderFilters(); run();
  });
  filtEl.addEventListener('click', (e) => { const b = e.target.closest('[data-x]'); if (!b) return; ({ excel: toExcel, pdf: toPdf, print: () => window.print() })[b.dataset.x](); });

  /* ---------- run & preview ---------- */
  const fmtCell = (c, v) => (c.fmt ? c.fmt(v) : c.num ? Util.num(v) : v ?? '');
  const totalsRow = () => {
    if (!current.totals || !result.rows.length) return null;
    const base = result.totalsFilter ? result.rows.filter(result.totalsFilter) : result.rows;
    const t = {}; result.columns.forEach((c, i) => { t[c.key] = i === 0 ? (result.totalsLabel || 'Total') : c.num && !c.noTotal ? Util.sum(base, (r) => r[c.key]) : ''; });
    return t;
  };
  const filterSummary = () => {
    const parts = [];
    if (current.filters.some((x) => x.startsWith('program'))) parts.push(f.program ? Store.program(f.program).full : 'All programs');
    if (current.filters.includes('range')) parts.push(R.text);
    if (f.block && current.filters.includes('block')) parts.push(`Block: ${f.block}`);
    if (f.status && current.filters.includes('status')) parts.push(`Status: ${f.status}`);
    return parts.join(' · ');
  };

  function run() {
    result = current.build();
    const prev = document.getElementById('report-preview');
    const t = totalsRow();
    prev.innerHTML = `<div class="report-preview-head"><div><strong>Preview</strong> <span class="meta">· ${Util.num(result.rows.length)} rows · ${esc(filterSummary())}</span></div><span class="meta">Generated ${Util.dateTime(new Date().toISOString())}</span></div>
      ${result.rows.length ? `<div class="report-table-wrap"><table class="table compact"><thead><tr>${result.columns.map((c) => `<th class="${c.num ? 'num' : ''}">${esc(c.label)}</th>`).join('')}</tr></thead>
      <tbody>${result.rows.map((r) => `<tr>${result.columns.map((c) => `<td class="${c.num ? 'num' : ''}">${esc(fmtCell(c, r[c.key]))}</td>`).join('')}</tr>`).join('')}</tbody>
      ${t ? `<tfoot><tr>${result.columns.map((c) => `<td class="${c.num ? 'num' : ''}">${esc(c.num && t[c.key] !== '' ? Util.num(t[c.key]) : t[c.key])}</td>`).join('')}</tr></tfoot>` : ''}</table></div>` : `<div class="empty">${icon('search')}<strong>No data for these filters</strong>Try widening the month range or choosing another block.</div>`}`;

    const chartEl = document.getElementById('report-chart');
    if (result.chart && window.Chart && result.rows.length) {
      chartEl.classList.remove('hidden');
      const ch = result.chart;
      chart = Charts.card(chartEl, {
        title: current.title, sub: result.chartSub || filterSummary(), height: ch.horizontal && ch.labels.length > 8 ? 'tall' : '',
        build: () => ({ type: ch.type, horizontal: ch.horizontal, stacked: ch.stacked, data: { labels: ch.labels, datasets: ch.datasets.map((d) => ({ ...d })) }, options: current.id === 'grants' ? { scales: { x: { ticks: { callback: (v) => Util.moneyShort(v) } } } } : {} }),
        table: () => ({ columns: [{ key: 'l', label: 'Label' }, ...ch.datasets.map((d, i) => ({ key: 'd' + i, label: d.label, num: true }))], rows: ch.labels.map((l, j) => { const o = { l }; ch.datasets.forEach((d, i) => (o['d' + i] = d.data[j])); return o; }) }),
      });
    } else { chartEl.classList.add('hidden'); chartEl.innerHTML = ''; chart = null; }
  }

  /* ---------- export ---------- */
  const exportCols = () => result.columns.map((c) => ({ label: c.label, value: (r) => (c.fmt ? c.fmt(r[c.key]) : r[c.key]) }));
  function toExcel() {
    if (!result.rows.length) return UI.toast('Nothing to export for these filters.', 'info');
    const t = totalsRow();
    Export.excel(current.title, [{ name: current.title.slice(0, 31), title: `${current.title} — ${filterSummary()}`, columns: exportCols(), rows: t ? [...result.rows, t] : result.rows }]);
    Store.log('Exported', 'reports', '—', `${current.title} (Excel) · ${filterSummary()}`);
  }
  function toPdf() {
    if (!result.rows.length) return UI.toast('Nothing to export for these filters.', 'info');
    const t = totalsRow();
    const sections = [];
    if (chart && chart.image()) sections.push({ image: chart.image(), ratio: chart.ratio() });
    sections.push({ columns: result.columns.map((c) => ({ label: c.label, value: (r) => (c.num && r[c.key] !== '' ? Util.num(r[c.key]) : c.fmt ? c.fmt(r[c.key]) : r[c.key]) })), rows: t ? [...result.rows, t] : result.rows });
    Export.pdf({ title: current.title, subtitle: filterSummary(), sections, orientation: result.columns.length > 7 ? 'landscape' : 'portrait', filename: current.title });
    Store.log('Exported', 'reports', '—', `${current.title} (PDF) · ${filterSummary()}`);
  }

  renderList(); renderFilters(); run();
})();
