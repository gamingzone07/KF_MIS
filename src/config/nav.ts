/* Sidebar navigation — module keys double as route paths (/dashboard, /programs, …). */
import type { ModuleKey } from '@/types/models';

export interface NavItem { key: ModuleKey; label: string }
export interface NavGroup { group: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  { group: 'Overview', items: [{ key: 'dashboard', label: 'Dashboard' }] },
  { group: 'Program data', items: [
    { key: 'programs', label: 'Programs' },
    { key: 'beneficiaries', label: 'Beneficiaries' },
    { key: 'schools', label: 'Schools & Centres' },
    { key: 'activities', label: 'Field Activities' },
    { key: 'reflections', label: 'Session Reflections' },
  ] },
  { group: 'Fundraising', items: [{ key: 'donors', label: 'Donors & Grants' }] },
  { group: 'Insights', items: [{ key: 'reports', label: 'Reports' }] },
  { group: 'Administration', items: [
    { key: 'users', label: 'Users' },
    { key: 'roles', label: 'Roles & Permissions' },
    { key: 'audit', label: 'Audit Log' },
    { key: 'settings', label: 'Settings' },
  ] },
];

/** Programs with a dedicated dashboard — shown as extra sidebar links under Dashboard
    (kept out of NAV, which also drives the per-module permission matrix). */
export const PROGRAM_DASHBOARDS: { program: string; label: string }[] = [
  { program: 'AGP', label: 'AGP Dashboard' },
];

export const LABELS =Object.fromEntries(NAV.flatMap((g) => g.items.map((i) => [i.key, i.label]))) as Record<ModuleKey, string>;

/** Route path for a module, optionally with query params. */
export function href(key: string, query?: Record<string, string | undefined> | string): string {
  if (!query) return `/${key}`;
  const qs = typeof query === 'string' ? query : new URLSearchParams(Object.entries(query).filter(([, v]) => v != null) as [string, string][]).toString();
  return qs ? `/${key}?${qs}` : `/${key}`;
}
