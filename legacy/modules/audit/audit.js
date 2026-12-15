/* Audit Log module — read-only event trail */
(function () {
  if (!App.init('audit')) return;
  const { esc, icon } = { esc: Util.esc, icon: UI.icon };
  const ICON = { Created: 'plus', Updated: 'edit', Deleted: 'trash', Exported: 'download', Imported: 'upload', Login: 'user', Logout: 'logout', Verified: 'check', 'Permissions changed': 'roles', Submitted: 'upload', 'Re-enrolled': 'refresh', 'Password reset': 'key', Activated: 'checkCircle', Deactivated: 'ban' };
  const modLabel = (m) => (m === 'auth' ? 'Sign-in' : App.LABELS[m] || (m === 'grants' ? 'Donors & Grants' : m));
  const days = (iso) => (Date.now() - new Date(iso).getTime()) / 864e5;
  const rows = () => Store.all('audit');

  const columns = [
    { key: 'at', label: 'When', render: (r) => `<span class="when">${Util.ago(r.at)}<small>${Util.dateTime(r.at)}</small></span>` },
    { key: 'user', label: 'User', render: (r) => UI.who(r.user) },
    { key: 'action', label: 'Action', render: (r) => `<span class="act ${r.action.split(' ')[0].toLowerCase()}">${icon(ICON[r.action] || 'info')}${esc(r.action)}</span>` },
    { key: 'module', label: 'Module', value: (r) => modLabel(r.module) },
    { key: 'record', label: 'Record' },
    { key: 'detail', label: 'Details', render: (r) => `<span class="secondary">${esc(r.detail)}</span>` },
  ];
  const table = new UI.DataTable('#table', {
    columns, rows, pageSize: 25, dateFilter: { value: (r) => DateRange.iso(new Date(r.at)), label: 'When' }, defaultSort: { key: 'at', dir: 'desc' }, searchPlaceholder: 'Search user, record or detail…',
    filters: [
      { key: 'action', label: 'Action', options: () => Util.uniq(rows().map((r) => r.action)).sort() },
      { key: 'module', label: 'Module', options: () => Util.uniq(rows().map((r) => r.module)).map((m) => ({ value: m, label: modLabel(m) })) },
      { key: 'user', label: 'User', options: () => Util.uniq(rows().map((r) => r.user)).sort() },
    ],
    onRefresh: (list) => renderStats(list),
  });

  function renderStats() {
    const all = rows();
    document.getElementById('stats').innerHTML = UI.kpiTiles([
      { label: 'Events (24 h)', value: Util.num(all.filter((r) => days(r.at) <= 1).length), meta: `${Util.num(all.length)} events retained`, icon: 'audit' },
      { label: 'Changes (7 days)', value: Util.num(all.filter((r) => days(r.at) <= 7 && !['Login', 'Logout', 'Exported'].includes(r.action)).length), meta: 'creates, edits, deletes', icon: 'edit' },
      { label: 'Deletions (7 days)', value: Util.num(all.filter((r) => days(r.at) <= 7 && r.action === 'Deleted').length), meta: 'review for data-loss risk', icon: 'trash' },
      { label: 'Active users (7 days)', value: Util.num(Util.uniq(all.filter((r) => days(r.at) <= 7).map((r) => r.user)).length), meta: `${all.filter((r) => days(r.at) <= 7 && r.action === 'Exported').length} exports`, icon: 'users' },
    ]);
  }

  const actions = document.getElementById('page-actions');
  const cols = [{ label: 'Timestamp', value: (r) => Util.dateTime(r.at) }, { label: 'User', value: (r) => r.user }, { label: 'Action', value: (r) => r.action }, { label: 'Module', value: (r) => modLabel(r.module) }, { label: 'Record', value: (r) => r.record }, { label: 'Details', value: (r) => r.detail }];
  if (Auth.can('audit', 'export')) UI.exportButton(actions, {
    onExcel: () => Export.excel('Audit Log', [{ name: 'Audit Log', columns: cols, rows: table.filtered() }]),
    onCsv: () => Export.csv('Audit Log', cols, table.filtered()),
    onPdf: () => Export.pdf({ title: 'Audit Log', subtitle: `${table.filtered().length} events`, columns: cols, rows: table.filtered(), orientation: 'landscape', filename: 'Audit Log' }),
  });
  if (Auth.can('audit', 'delete')) {
    const b = Util.h(`<button class="btn">${icon('trash')}Purge old entries</button>`);
    b.addEventListener('click', async () => {
      const old = rows().filter((r) => days(r.at) > 90).length;
      if (!old) return UI.toast('No entries older than 90 days.', 'info');
      if (!(await UI.confirm({ title: 'Purge audit entries?', message: `${old} entries older than 90 days will be permanently removed. Export them first if you need a record.`, confirmLabel: 'Purge' }))) return;
      Store.data.audit = rows().filter((r) => days(r.at) <= 90); Store.save(); Store.log('Deleted', 'audit', `${old} records`, 'Purged entries older than 90 days'); table.refresh(); UI.toast(`${old} entries purged`);
    });
    actions.appendChild(b);
  }
})();
