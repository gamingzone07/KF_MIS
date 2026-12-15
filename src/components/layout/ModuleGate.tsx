/* Per-page guard: shows "Access restricted" when the role can't view the module,
   sets the document title, and shows a banner when the page was opened from a notification. */
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { db } from '@/store/db';
import { auth, useAuth } from '@/store/auth';
import { storage } from '@/lib/util';
import { LABELS, href } from '@/config/nav';
import { Icon } from '@/components/ui/Icon';
import { FOCUS_KEY } from './notifications';
import type { ModuleKey } from '@/types/models';

export function ModuleGate({ module, title, children }: { module: ModuleKey; title?: string; children: ReactNode }) {
  useAuth();
  const { search } = useLocation();
  const allowed = auth.can(module, 'view');
  useEffect(() => {
    if (allowed) document.title = `${title || LABELS[module]} · ${db.data.org.name} CRM`;
  }, [allowed, module, title]);

  if (!allowed) {
    const role = auth.role();
    const first = auth.firstAllowedPage();
    return (
      <div className="card denied">
        <Icon name="lock" />
        <h2>Access restricted</h2>
        <p>Your role <strong>{role ? role.name : ''}</strong> doesn't have permission to view <strong>{LABELS[module] || module}</strong>. Ask a Super Admin to update your role in Roles &amp; Permissions.</p>
        {first && <Link className="btn btn-primary" to={href(first)}>Go to {LABELS[first]}</Link>}
      </div>
    );
  }
  return (
    <>
      <NotificationBanner />
      {/* remount the page when its query changes so URL-driven filters (?status=, ?id=) re-apply */}
      <Fragment key={search}>{children}</Fragment>
    </>
  );
}

function NotificationBanner() {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const nt = params.get('nt');
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [title, setTitle] = useState('Opened from a notification');

  useEffect(() => {
    if (!nt) return;
    try {
      const info = JSON.parse(storage.get(FOCUS_KEY, true) || 'null') as { id: string; text: string } | null;
      setTitle(info && info.id === nt ? info.text : 'Opened from a notification');
    } catch { /* ignore */ }
    storage.remove(FOCUS_KEY, true);
  }, [nt]);

  if (!nt || dismissed === nt) return null;
  return (
    <div className="focus-banner" role="status">
      <Icon name="bell" />
      <span><strong>From notification</strong>{title}</span>
      <Link className="btn btn-sm btn-ghost" to={pathname}>Show everything</Link>
      <button className="btn btn-ghost btn-icon btn-sm" aria-label="Dismiss" onClick={() => setDismissed(nt)}><Icon name="x" /></button>
    </div>
  );
}
