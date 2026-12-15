/* Notifications — each has a stable id (includes the count/date so a change re-surfaces it),
   a deep link to the exact records, and read/unread state remembered per user. */
import { auth } from '@/store/auth';
import { fmtDate, storage, today } from '@/lib/util';
import { href } from '@/config/nav';
import type { IconName } from '@/components/ui/Icon';

export interface Notification { id: string; icon: IconName; tone: 'info' | 'warn'; text: string; sub: string; link: string }

export function buildNotifications(): Notification[] {
  const out: Notification[] = [];
  const link = (mod: string, q: string, id: string) => href(mod, `${q}${q ? '&' : ''}nt=${encodeURIComponent(id)}`);
  const pending = auth.scoped('activities').filter((a) => a.status === 'Submitted').length;
  if (pending && auth.can('activities', 'edit')) out.push({ id: `verify-${pending}`, icon: 'activities', tone: 'info', text: `${pending} field activity entries awaiting verification`, sub: 'Field Activities · review and verify', link: link('activities', 'status=Submitted', `verify-${pending}`) });
  const drafts = auth.scoped('activities').filter((a) => a.status === 'Draft').length;
  if (drafts && auth.can('activities', 'view')) out.push({ id: `drafts-${drafts}`, icon: 'edit', tone: 'warn', text: `${drafts} activity entries still in draft`, sub: 'Field Activities · submit or complete them', link: link('activities', 'status=Draft', `drafts-${drafts}`) });
  if (auth.can('donors', 'view')) {
    const soon = auth.scoped('grants')
      .filter((g) => g.status === 'Active' && g.nextReport && g.nextReport >= today() && (new Date(g.nextReport).getTime() - Date.now()) / 864e5 <= 30)
      .sort((a, b) => a.nextReport.localeCompare(b.nextReport));
    soon.forEach((g) => {
      const days = Math.ceil((new Date(g.nextReport).getTime() - new Date(today()).getTime()) / 864e5);
      const id = `report-${g.id}-${g.nextReport}`;
      out.push({ id, icon: 'donors', tone: days <= 14 ? 'warn' : 'info', text: `Donor report due ${days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`} — ${g.title}`, sub: `Donors & Grants · due ${fmtDate(g.nextReport)}`, link: link('donors', `tab=grants&id=${g.id}`, id) });
    });
  }
  const follow = auth.scoped('reflections').filter((r) => r.followUp === 'Yes').length;
  if (follow && auth.can('reflections', 'view')) out.push({ id: `followup-${follow}`, icon: 'reflections', tone: 'warn', text: `${follow} sessions flagged for follow-up`, sub: 'Session Reflections · close them once done', link: link('reflections', 'followUp=Yes', `followup-${follow}`) });
  return out;
}

const key = () => `kf_notif_read_${auth.user()?.id ?? ''}`;
export function readSet(): Set<string> {
  try { return new Set(JSON.parse(storage.get(key()) || '[]') as string[]); } catch { return new Set(); }
}
export function saveRead(set: Set<string>) { storage.set(key(), JSON.stringify([...set].slice(-200))); }

export const FOCUS_KEY = 'kf_notif_focus';
