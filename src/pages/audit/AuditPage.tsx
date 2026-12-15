/* Audit Log module — read-only event trail. */
import { db, useDb } from '@/store/db';
import { auth, useAuth } from '@/store/auth';
import { ago, fmtDateTime, num, uniq } from '@/lib/util';
import { isoOf } from '@/lib/dateRange';
import { exportCsv, exportExcel, exportPdf, type ExportColumn } from '@/lib/export';
import { LABELS } from '@/config/nav';
import { DataTable, useDataTable, type Column } from '@/components/ui/DataTable';
import { KpiTiles, PageHead, Who } from '@/components/ui/display';
import { Icon, type IconName } from '@/components/ui/Icon';
import { ExportButton } from '@/components/ui/ExportButton';
import { confirm } from '@/components/ui/dialogs';
import { toast } from '@/components/ui/toast';
import type { AuditEntry } from '@/types/models';
import './audit.css';

const ICON: Record<string, IconName> = {
  Created: 'plus', Updated: 'edit', Deleted: 'trash', Exported: 'download', Imported: 'upload', Login: 'user', Logout: 'logout', Verified: 'check',
  'Permissions changed': 'roles', Submitted: 'upload', 'Re-enrolled': 'refresh', 'Password reset': 'key', Activated: 'checkCircle', Deactivated: 'ban',
};
const modLabel = (m: string) => (m === 'auth' ? 'Sign-in' : (LABELS as Record<string, string>)[m] || (m === 'grants' ? 'Donors & Grants' : m));
const days = (iso: string) => (Date.now() - new Date(iso).getTime()) / 864e5;
const rows = () => db.all('audit');

const columns: Column<AuditEntry>[] = [
  { key: 'at', label: 'When', render: (r) => <span className="when">{ago(r.at)}<small>{fmtDateTime(r.at)}</small></span> },
  { key: 'user', label: 'User', render: (r) => <Who name={r.user} /> },
  { key: 'action', label: 'Action', render: (r) => <span className={`act ${r.action.split(' ')[0].toLowerCase()}`}><Icon name={ICON[r.action] || 'info'} />{r.action}</span> },
  { key: 'module', label: 'Module', value: (r) => modLabel(r.module) },
  { key: 'record', label: 'Record' },
  { key: 'detail', label: 'Details', render: (r) => <span className="secondary">{r.detail}</span> },
];

const exportCols: ExportColumn<AuditEntry>[] = [
  { label: 'Timestamp', value: (r) => fmtDateTime(r.at) }, { label: 'User', value: (r) => r.user }, { label: 'Action', value: (r) => r.action },
  { label: 'Module', value: (r) => modLabel(r.module) }, { label: 'Record', value: (r) => r.record }, { label: 'Details', value: (r) => r.detail },
];

function AuditStats() {
  const all = rows();
  const week = all.filter((r) => days(r.at) <= 7);
  return (
    <div className="kpis">
      <KpiTiles items={[
        { label: 'Events (24 h)', value: num(all.filter((r) => days(r.at) <= 1).length), meta: `${num(all.length)} events retained`, icon: 'audit' },
        { label: 'Changes (7 days)', value: num(week.filter((r) => !['Login', 'Logout', 'Exported'].includes(r.action)).length), meta: 'creates, edits, deletes', icon: 'edit' },
        { label: 'Deletions (7 days)', value: num(week.filter((r) => r.action === 'Deleted').length), meta: 'review for data-loss risk', icon: 'trash' },
        { label: 'Active users (7 days)', value: num(uniq(week.map((r) => r.user)).length), meta: `${week.filter((r) => r.action === 'Exported').length} exports`, icon: 'users' },
      ]} />
    </div>
  );
}

async function purge() {
  const old = rows().filter((r) => days(r.at) > 90).length;
  if (!old) return toast('No entries older than 90 days.', 'info');
  if (!(await confirm({ title: 'Purge audit entries?', message: `${old} entries older than 90 days will be permanently removed. Export them first if you need a record.`, confirmLabel: 'Purge' }))) return;
  db.data.audit = rows().filter((r) => days(r.at) <= 90);
  db.save();
  db.log('Deleted', 'audit', `${old} records`, 'Purged entries older than 90 days');
  toast(`${old} entries purged`);
}

export default function AuditPage() {
  useDb();
  useAuth();
  const all = rows();
  const table = useDataTable<AuditEntry>({
    rows: all, columns, pageSize: 25, defaultSort: { key: 'at', dir: 'desc' },
    dateFilter: { value: (r) => isoOf(new Date(r.at)), label: 'When' },
    filters: [
      { key: 'action', label: 'Action', options: uniq(all.map((r) => r.action)).sort() },
      { key: 'module', label: 'Module', options: uniq(all.map((r) => r.module)).map((m) => ({ value: m, label: modLabel(m) })) },
      { key: 'user', label: 'User', options: uniq(all.map((r) => r.user)).sort() },
    ],
  });
  const list = table.filtered;

  return (
    <>
      <PageHead
        title="Audit Log"
        sub="Every create, update, delete, export and sign-in — who did what, and when."
        actions={(
          <>
            {auth.can('audit', 'export') && (
              <ExportButton
                onExcel={() => exportExcel('Audit Log', [{ name: 'Audit Log', columns: exportCols, rows: list }])}
                onCsv={() => exportCsv('Audit Log', exportCols, list)}
                onPdf={() => exportPdf({ title: 'Audit Log', subtitle: `${list.length} events`, columns: exportCols, rows: list, orientation: 'landscape', filename: 'Audit Log' })}
              />
            )}
            {auth.can('audit', 'delete') && <button className="btn" onClick={purge}><Icon name="trash" />Purge old entries</button>}
          </>
        )}
      />
      <AuditStats />
      <div className="card">
        <DataTable table={table} searchPlaceholder="Search user, record or detail…" />
      </div>
    </>
  );
}
