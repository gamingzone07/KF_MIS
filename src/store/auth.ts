/* ==========================================================================
   Auth & permissions — the signed-in user id lives in session/local storage;
   permissions come from the user's role in the database.
   ========================================================================== */
import { useSyncExternalStore } from 'react';
import { db } from './db';
import { storage } from '@/lib/util';
import { HIDDEN_MODULES, isActiveProgram } from '@/config/programs';
import type { Action, ModuleKey, Program, Role, User } from '@/types/models';

const SESSION_KEY = 'kf_crm_session';
const PAGE_ORDER: ModuleKey[] = ['dashboard', 'activities', 'beneficiaries', 'reflections', 'donors', 'reports', 'programs', 'schools', 'users', 'roles', 'audit', 'settings'];

let sessionVersion = 0;
const listeners = new Set<() => void>();
const emit = () => { sessionVersion++; listeners.forEach((l) => l()); };

/** Why this account can't sign in right now, or null if it can. Accounts limited to programs that are
    switched off (ACTIVE_PROGRAMS in config/programs.ts) are blocked; an empty program list = all programs. */
export function signInBlock(u: User): string | null {
  if (u.status !== 'Active') return 'This account is inactive. Contact your administrator.';
  if (u.programs?.length && !u.programs.some(isActiveProgram)) return 'Sign-in is open only for Adolescent Girls Program (AGP) accounts for now.';
  return null;
}

export const auth = {
  user(): User | null {
    const id = storage.get(SESSION_KEY, true) || storage.get(SESSION_KEY);
    const u = id ? db.get('users', id) ?? null : null;
    return u && !signInBlock(u) ? u : null; // a saved session of a blocked account is signed out
  },
  login(email: string, password: string, remember: boolean): { ok: true; user: User } | { ok: false; error: string } {
    const u = db.all('users').find((x) => x.email.toLowerCase() === String(email).trim().toLowerCase());
    if (!u || u.password !== password) return { ok: false, error: 'Invalid email or password.' };
    const blocked = signInBlock(u);
    if (blocked) return { ok: false, error: blocked };
    storage.set(SESSION_KEY, u.id, true);
    if (remember) storage.set(SESSION_KEY, u.id);
    u.lastLogin = new Date().toISOString();
    emit();
    db.log('Login', 'auth', '—', 'Signed in');
    return { ok: true, user: u };
  },
  logout() {
    storage.remove(SESSION_KEY, true);
    storage.remove(SESSION_KEY);
    emit();
  },
  role(): Role | null {
    const u = this.user();
    return u ? db.get('roles', u.role) ?? null : null;
  },
  can(module: string, action: Action = 'view'): boolean {
    if (HIDDEN_MODULES.includes(module)) return false; // switched off for now (config/programs.ts)
    const r = this.role();
    return !!r?.permissions[module as ModuleKey]?.[action];
  },
  /** Program ids the user may see (an empty list on the user record = all active programs). */
  programIds(): string[] {
    const u = this.user();
    const all = db.all('programs').map((p) => p.id).filter(isActiveProgram); // only programs switched on
    if (!u || !u.programs || !u.programs.length) return all;
    return u.programs.filter((p) => all.includes(p));
  },
  programs(): Program[] {
    const ids = this.programIds();
    return db.all('programs').filter((p) => ids.includes(p.id));
  },
  inScope(rec: { program?: unknown }): boolean {
    return !rec.program || this.programIds().includes(String(rec.program));
  },
  scoped<C extends 'schools' | 'beneficiaries' | 'activities' | 'reflections' | 'grants' | 'programs'>(col: C) {
    return db.all(col).filter((r) => this.inScope(r as { program?: unknown }));
  },
  firstAllowedPage(): ModuleKey | null {
    return PAGE_ORDER.find((m) => this.can(m, 'view')) || null;
  },
};

db.actor = () => auth.user()?.name ?? null;

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  const off = db.subscribe(fn);
  return () => { listeners.delete(fn); off(); };
};
const snapshot = () => `${sessionVersion}:${db.getVersion()}`;

/** Re-renders on sign-in/out and on data changes (roles, users). */
export function useAuth() {
  useSyncExternalStore(subscribe, snapshot);
  return auth;
}
