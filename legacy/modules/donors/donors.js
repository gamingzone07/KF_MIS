/* Donors & Grants module */
(function () {
  if (!App.init('donors')) return;
  const { esc } = Util;
  const M = Store.data.masters;
  const DONOR_STATUS = ['Active', 'Prospect', 'Lapsed'];
  const GRANT_STATUS = ['Proposal', 'Active', 'Closed'];
  const FREQ = ['Monthly', 'Quarterly', 'Half-yearly', 'Annual'];
  const donorName = (id) => (Store.get('donors', id) || {}).name || '—';
  const grantsOf = (id) => Store.all('grants').filter((g) => g.donor === id);
  const lifetime = (id) => Util.sum(grantsOf(id).filter((g) => g.status !== 'Proposal'), (g) => g.amount);
  let chart = null;

  /* ---------------- Donors ---------------- */
  const donors = UI.crud({
    module: 'donors', collection: 'donors', entity: 'Donor', entityPlural: 'Donors', idPrefix: 'DNR', idWidth: 3, scoped: false,
    mount: '#donor-table', actionsMount: '#donor-actions', exportName: 'Donors', dateFilter: { key: 'since', label: 'Donor since' }, defaultSort: { key: 'name', dir: 'asc' },
    columns: [
      { key: 'name', label: 'Donor', render: (r) => UI.who(r.name, `${r.id} · ${r.city || ''}`) },
      { key: 'type', label: 'Type', render: (r) => `<span class="chip">${esc(r.type)}</span>` },
      { key: 'contact', label: 'Contact person', render: (r) => `${esc(r.contact)}<span class="cell-sub">${esc(r.email)}</span>` },
      { key: 'grants', label: 'Grants', align: 'num', value: (r) => grantsOf(r.id).length },
      { key: 'lifetime', label: 'Lifetime giving', align: 'num', value: lifetime, render: (r) => `<span class="money">${Util.money(lifetime(r.id))}</span>` },
      { key: 'since', label: 'Since', render: (r) => Util.date(r.since) },
      { key: 'status', label: 'Status', render: (r) => UI.badge(r.status) },
    ],
    exportColumns: [
      { label: 'ID', value: (r) => r.id }, { label: 'Donor', value: (r) => r.name }, { label: 'Type', value: (r) => r.type }, { label: 'Contact Person', value: (r) => r.contact },
      { label: 'Email', value: (r) => r.email }, { label: 'Phone', value: (r) => r.phone }, { label: 'City', value: (r) => r.city }, { label: 'Since', value: (r) => r.since },
      { label: 'Grants', value: (r) => grantsOf(r.id).length }, { label: 'Lifetime Giving (INR)', value: lifetime }, { label: 'Status', value: (r) => r.status }, { label: 'Notes', value: (r) => r.notes },
    ],
    filters: [{ key: 'type', label: 'Type', options: M.donorTypes }, { key: 'status', label: 'Status', options: DONOR_STATUS }],
    fields: [
      { type: 'section', label: 'Organisation' },
      { key: 'name', label: 'Donor / organisation name', required: true, span: 2 },
      { key: 'type', label: 'Donor type', type: 'select', options: M.donorTypes, required: true },
      { key: 'status', label: 'Relationship status', type: 'select', options: DONOR_STATUS, required: true },
      { key: 'city', label: 'City' },
      { key: 'since', label: 'Donor since', type: 'date' },
      { type: 'section', label: 'Primary contact' },
      { key: 'contact', label: 'Contact person', required: true },
      { key: 'phone', label: 'Phone', type: 'tel', pattern: '^[0-9+\\- ]{8,15}$', patternMsg: 'Enter a valid phone number.' },
      { key: 'email', label: 'Email', type: 'email', required: true, span: 2 },
      { key: 'notes', label: 'Notes', type: 'textarea', span: 2 },
    ],
    defaults: () => ({ type: 'CSR', status: 'Prospect', since: Util.today() }),
    canDelete: (r) => (grantsOf(r.id).length ? `${r.name} has ${grantsOf(r.id).length} grant(s). Delete or reassign them first.` : true),
    onRefresh: () => { refreshOverview(); document.getElementById('c-donors').textContent = Store.all('donors').length; },
    detail: (r) => {
      const gs = grantsOf(r.id);
      return `<div style="display:flex;gap:6px;margin-bottom:14px">${UI.badge(r.status)}<span class="chip">${esc(r.type)}</span></div>
        <dl class="dl"><dt>Contact</dt><dd>${esc(r.contact)}</dd><dt>Email</dt><dd><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></dd><dt>Phone</dt><dd>${esc(r.phone || '—')}</dd><dt>City</dt><dd>${esc(r.city || '—')}</dd><dt>Donor since</dt><dd>${Util.date(r.since)}</dd><dt>Lifetime giving</dt><dd>${Util.money(lifetime(r.id))}</dd></dl>
        ${r.notes ? `<div class="detail-section"><h3>Notes</h3><p class="secondary">${esc(r.notes)}</p></div>` : ''}
        <div class="detail-section"><h3>Grants (${gs.length})</h3>${gs.length ? `<table class="table compact"><thead><tr><th>Grant</th><th>Status</th><th class="num">Sanctioned</th><th>Utilised</th></tr></thead><tbody>${gs.map((g) => `<tr><td>${esc(g.title)}<span class="cell-sub">${Util.date(g.start)} – ${Util.date(g.end)}</span></td><td>${UI.badge(g.status)}</td><td class="num">${Util.moneyShort(g.amount)}</td><td style="min-width:110px">${UI.progress(g.utilised, g.received)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No grants recorded yet.</p>'}</div>`;
    },
  });

  /* ---------------- Grants ---------------- */
  const grants = UI.crud({
    module: 'donors', collection: 'grants', entity: 'Grant', entityPlural: 'Grants', idPrefix: 'GRT', idWidth: 3,
    mount: '#grant-table', actionsMount: '#grant-actions', exportName: 'Grants', dateFilter: { key: 'start', label: 'Start date' }, formSize: 'lg', titleOf: (r) => r.title, defaultSort: { key: 'start', dir: 'desc' },
    searchKeys: (r) => `${r.id} ${r.title} ${donorName(r.donor)}`,
    columns: [
      { key: 'title', label: 'Grant', render: (r) => `<strong>${esc(r.title)}</strong><span class="cell-sub">${esc(r.id)} · ${esc(donorName(r.donor))}</span>` },
      { key: 'program', label: 'Program', render: (r) => UI.programChip(r.program), value: (r) => (Store.program(r.program) || {}).name },
      { key: 'amount', label: 'Sanctioned', align: 'num', render: (r) => `<span class="money">${Util.money(r.amount)}</span>` },
      { key: 'received', label: 'Received', align: 'num', render: (r) => `<span class="money">${Util.money(r.received)}</span>` },
      { key: 'util', label: 'Utilisation of receipts', value: (r) => (r.received ? r.utilised / r.received : 0), render: (r) => `<div style="min-width:130px">${UI.progress(r.utilised, r.received)}</div>` },
      { key: 'end', label: 'Period', render: (r) => `${Util.date(r.start)}<span class="cell-sub">to ${Util.date(r.end)}</span>` },
      { key: 'nextReport', label: 'Next report', render: (r) => (r.nextReport ? Util.date(r.nextReport) : '<span class="muted">—</span>') },
      { key: 'status', label: 'Status', render: (r) => UI.badge(r.status) },
    ],
    exportColumns: [
      { label: 'ID', value: (r) => r.id }, { label: 'Grant', value: (r) => r.title }, { label: 'Donor', value: (r) => donorName(r.donor) }, { label: 'Program', value: (r) => (Store.program(r.program) || {}).name },
      { label: 'Sanctioned (INR)', value: (r) => r.amount }, { label: 'Received (INR)', value: (r) => r.received }, { label: 'Utilised (INR)', value: (r) => r.utilised },
      { label: 'Balance (INR)', value: (r) => r.received - r.utilised }, { label: 'Utilisation %', value: (r) => Util.pct(r.utilised, r.received) },
      { label: 'Start', value: (r) => r.start }, { label: 'End', value: (r) => r.end }, { label: 'Reporting', value: (r) => r.frequency }, { label: 'Next Report', value: (r) => r.nextReport }, { label: 'Status', value: (r) => r.status },
    ],
    filters: [
      { key: 'donor', label: 'Donor', options: () => Store.all('donors').map((d) => ({ value: d.id, label: d.name })) },
      { key: 'program', label: 'Program', options: UI.programOptions() },
      { key: 'status', label: 'Status', options: GRANT_STATUS },
    ],
    fields: [
      { type: 'section', label: 'Grant' },
      { key: 'title', label: 'Grant title', required: true, span: 2 },
      { key: 'donor', label: 'Donor', type: 'select', options: () => Store.all('donors').map((d) => ({ value: d.id, label: d.name })), required: true },
      { key: 'program', label: 'Program funded', type: 'select', options: UI.programOptions(), required: true },
      { key: 'start', label: 'Start date', type: 'date', required: true },
      { key: 'end', label: 'End date', type: 'date', required: true, validate: (v, a) => (v && a.start && v < a.start ? 'End date must be after start date.' : '') },
      { type: 'section', label: 'Finance (INR)' },
      { key: 'amount', label: 'Sanctioned amount', type: 'number', min: 0, required: true },
      { key: 'received', label: 'Received to date', type: 'number', min: 0, required: true, validate: (v, a) => (Number(v) > Number(a.amount) ? 'Cannot exceed the sanctioned amount.' : '') },
      { key: 'utilised', label: 'Utilised to date', type: 'number', min: 0, required: true, validate: (v, a) => (Number(v) > Number(a.received) ? 'Cannot exceed the amount received.' : '') },
      { key: 'status', label: 'Status', type: 'select', options: GRANT_STATUS, required: true },
      { type: 'section', label: 'Reporting' },
      { key: 'frequency', label: 'Reporting frequency', type: 'select', options: FREQ, required: true },
      { key: 'nextReport', label: 'Next report due', type: 'date' },
    ],
    defaults: () => ({ status: 'Proposal', frequency: 'Quarterly', received: 0, utilised: 0, start: Util.today() }),
    toRecord: (v) => ({ ...v, amount: Number(v.amount) || 0, received: Number(v.received) || 0, utilised: Number(v.utilised) || 0 }),
    onRefresh: () => { refreshOverview(); document.getElementById('c-grants').textContent = Auth.scoped('grants').length; },
    detail: (r) => `<div style="display:flex;gap:6px;margin-bottom:14px">${UI.badge(r.status)}${UI.programChip(r.program)}</div>
      <div class="kpis" style="grid-template-columns:repeat(3,1fr)">
        <div class="card kpi"><div class="kpi-label">Sanctioned</div><div class="kpi-value" style="font-size:20px">${Util.moneyShort(r.amount)}</div></div>
        <div class="card kpi"><div class="kpi-label">Received</div><div class="kpi-value" style="font-size:20px">${Util.moneyShort(r.received)}</div><div class="kpi-meta">${Util.pct(r.received, r.amount)} of sanction</div></div>
        <div class="card kpi"><div class="kpi-label">Utilised</div><div class="kpi-value" style="font-size:20px">${Util.moneyShort(r.utilised)}</div><div class="kpi-meta">${Util.pct(r.utilised, r.received)} of receipts</div></div></div>
      <dl class="dl"><dt>Donor</dt><dd>${esc(donorName(r.donor))}</dd><dt>Period</dt><dd>${Util.date(r.start)} – ${Util.date(r.end)}</dd><dt>Balance in hand</dt><dd>${Util.money(r.received - r.utilised)}</dd><dt>Pending from donor</dt><dd>${Util.money(r.amount - r.received)}</dd><dt>Reporting</dt><dd>${esc(r.frequency)}</dd><dt>Next report due</dt><dd>${Util.date(r.nextReport)}</dd></dl>`,
  });

  /* ---------------- Overview (KPIs, chart, due list) ---------------- */
  function refreshOverview() {
    const gs = Auth.scoped('grants');
    const active = gs.filter((g) => g.status === 'Active');
    const sanctioned = Util.sum(active, (g) => g.amount), received = Util.sum(active, (g) => g.received), utilised = Util.sum(active, (g) => g.utilised);
    const pipeline = Util.sum(gs.filter((g) => g.status === 'Proposal'), (g) => g.amount);
    document.getElementById('fund-kpis').innerHTML = UI.kpiTiles([
      { label: 'Active grants', value: Util.moneyShort(sanctioned), meta: `${active.length} grants from ${Util.uniq(active.map((g) => g.donor)).length} donors`, icon: 'rupee' },
      { label: 'Received', value: Util.moneyShort(received), meta: `${Util.pct(received, sanctioned)} of sanctioned`, icon: 'download' },
      { label: 'Utilised', value: Util.moneyShort(utilised), meta: `${Util.pct(utilised, received)} of receipts · balance ${Util.moneyShort(received - utilised)}`, icon: 'trend' },
      { label: 'Pipeline', value: Util.moneyShort(pipeline), meta: `${gs.filter((g) => g.status === 'Proposal').length} proposals under review`, icon: 'donors' },
    ]);
    const due = gs.filter((g) => g.nextReport && g.status === 'Active').sort((a, b) => a.nextReport.localeCompare(b.nextReport)).slice(0, 5);
    document.getElementById('due').innerHTML = `<div class="card-head"><div><h2>Donor reports due</h2><div class="sub">Next 5 reporting deadlines</div></div></div><div class="card-body"><ul class="due-list">${due.map((g) => {
      const days = Math.ceil((new Date(g.nextReport) - new Date(Util.today())) / 864e5);
      return `<li><div class="due-date"><b>${g.nextReport.slice(8, 10)}</b><span>${Util.MONTHS[+g.nextReport.slice(5, 7) - 1]}</span></div><div class="t"><strong>${esc(g.title)}</strong><small>${esc(donorName(g.donor))} · ${esc(g.frequency)}</small></div><span style="margin-left:auto">${days < 0 ? '<span class="badge bad">Overdue</span>' : days <= 14 ? `<span class="badge warn">${days} days</span>` : `<span class="badge plain">${days} days</span>`}</span></li>`;
    }).join('') || '<li class="muted">No upcoming reports.</li>'}</ul></div>`;
    if (chart) chart.update();
  }
  if (window.Chart) {
    const data = () => Auth.scoped('grants').filter((g) => g.status === 'Active').sort((a, b) => b.amount - a.amount);
    chart = Charts.card('#util-chart', {
      title: 'Grant utilisation', sub: 'Active grants — sanctioned vs received vs utilised (INR)', height: 'tall',
      build: () => {
        const d = data();
        return {
          type: 'bar', horizontal: true,
          data: { labels: d.map((g) => g.title.length > 28 ? g.title.slice(0, 27) + '…' : g.title), datasets: [
            { label: 'Sanctioned', data: d.map((g) => g.amount), backgroundColor: Charts.series(1) },
            { label: 'Received', data: d.map((g) => g.received), backgroundColor: Charts.series(2) },
            { label: 'Utilised', data: d.map((g) => g.utilised), backgroundColor: Charts.series(3) },
          ] },
          options: { scales: { x: { ticks: { callback: (v) => Util.moneyShort(v) } } }, plugins: { tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${Util.money(c.parsed.x)}` } } }, datasets: { bar: { barPercentage: 0.85, categoryPercentage: 0.75 } } },
        };
      },
      table: () => ({ columns: [{ key: 'title', label: 'Grant' }, { key: 'amount', label: 'Sanctioned', num: true }, { key: 'received', label: 'Received', num: true }, { key: 'utilised', label: 'Utilised', num: true }], rows: data() }),
    });
  }
  refreshOverview();

  /* ---------------- Tabs ---------------- */
  function showTab(t) {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
    document.querySelectorAll('[data-panel]').forEach((p) => p.classList.toggle('hidden', p.dataset.panel !== t));
    document.getElementById('donor-actions').classList.toggle('hidden', t !== 'donors');
    document.getElementById('grant-actions').classList.toggle('hidden', t !== 'grants');
  }
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  if (Util.qs('tab') === 'grants') showTab('grants');
  const id = Util.qs('id');
  if (id) { const d = Store.get('donors', id); if (d) donors.openDetail(d); const g = Store.get('grants', id); if (g) { showTab('grants'); grants.openDetail(g); } }
})();
