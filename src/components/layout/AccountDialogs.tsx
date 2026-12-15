/* "My profile" drawer and "Change password" modal from the account menu. */
import { db } from '@/store/db';
import { auth } from '@/store/auth';
import { fmtDate, fmtDateTime } from '@/lib/util';
import { LABELS } from '@/config/nav';
import { Drawer, Modal } from '@/components/ui/Modal';
import { Avatar, Badge, ProgramChip } from '@/components/ui/display';
import { FormFields, useForm, type FieldDef } from '@/components/ui/Form';
import { toast } from '@/components/ui/toast';
import type { ModuleKey } from '@/types/models';

export function ProfileDrawer({ onClose }: { onClose: () => void }) {
  const u = auth.user()!;
  const r = auth.role();
  return (
    <Drawer title={u.name} subtitle={u.designation || ''} onClose={onClose} buttons={[{ label: 'Close' }]}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
        <Avatar name={u.name} size={56} />
        <div><strong style={{ fontSize: 16 }}>{u.name}</strong><div className="muted">{u.email}</div></div>
      </div>
      <dl className="dl">
        <dt>Role</dt><dd>{r ? r.name : ''}</dd>
        <dt>Program access</dt><dd>{u.programs?.length ? u.programs.map((p) => <ProgramChip key={p} id={p} />) : 'All programs'}</dd>
        <dt>Phone</dt><dd>{u.phone || '—'}</dd>
        <dt>Status</dt><dd><Badge status={u.status} /></dd>
        <dt>Last login</dt><dd>{fmtDateTime(u.lastLogin)}</dd>
        <dt>Member since</dt><dd>{fmtDate(u.created)}</dd>
      </dl>
      {r && (
        <div className="detail-section">
          <h3>What you can do</h3>
          <div className="chips">
            {Object.entries(r.permissions).filter(([, p]) => p.view).map(([m, p]) => (
              <span key={m} className="chip">{LABELS[m as ModuleKey]}: {(['create', 'edit', 'delete', 'export'] as const).filter((a) => p[a]).join(', ') || 'view only'}</span>
            ))}
          </div>
        </div>
      )}
    </Drawer>
  );
}

const PASSWORD_FIELDS: FieldDef[] = [
  { key: 'current', label: 'Current password', type: 'password', required: true, span: 2 },
  { key: 'next', label: 'New password', type: 'password', required: true, span: 2, help: 'At least 8 characters with a number.', pattern: '^(?=.*\\d).{8,}$', patternMsg: 'Use at least 8 characters including a number.' },
  { key: 'confirm', label: 'Confirm new password', type: 'password', required: true, span: 2, validate: (v, all) => (v !== all.next ? 'Passwords do not match.' : '') },
];

export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const form = useForm(PASSWORD_FIELDS);
  const submit = () => {
    const u = auth.user()!;
    if (!form.validate()) return;
    if (form.values.current !== u.password) return form.setError('current', 'Current password is incorrect.');
    db.update('users', u.id, { password: form.values.next }, 'Password changed');
    onClose();
    toast('Password updated');
  };
  return (
    <Modal title="Change password" size="sm" onClose={onClose} buttons={[{ label: 'Cancel' }, { label: 'Update password', cls: 'btn-primary', onClick: submit }]}>
      <FormFields form={form} />
    </Modal>
  );
}
