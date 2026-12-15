/* ==========================================================================
   Mock database — the whole dataset lives in localStorage under one key.
   Records are mutated in place; every write bumps `version` and notifies
   subscribers so React components (via useDb) re-render.
   ========================================================================== */
import { useSyncExternalStore } from 'react';
import { buildSeed } from '@/data/seed';
import type { AuditEntry, Collection, DB, Program, RecordOf, School } from '@/types/models';
import { storage } from '@/lib/util';

const DB_KEY = 'kf_crm_db_v13';
['kf_crm_db_v1', 'kf_crm_db_v2', 'kf_crm_db_v3', 'kf_crm_db_v4', 'kf_crm_db_v5', 'kf_crm_db_v6', 'kf_crm_db_v7', 'kf_crm_db_v8', 'kf_crm_db_v9', 'kf_crm_db_v10', 'kf_crm_db_v11', 'kf_crm_db_v12'].forEach((k) => storage.remove(k)); // drop older datasets

type Listener = () => void;

class Database {
  data!: DB;
  private version = 0;
  private listeners = new Set<Listener>();
  /** Name written to the audit log; set by the auth module. */
  actor: () => string | null = () => null;

  constructor() { this.load(); }

  load(): DB {
    try {
      const raw = storage.get(DB_KEY);
      this.data = raw ? (JSON.parse(raw) as DB) : buildSeed();
      if (!raw) this.persist();
    } catch {
      this.data = buildSeed();
    }
    return this.data;
  }

  /* ---- subscription (for useSyncExternalStore) ---- */
  subscribe = (fn: Listener) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  /** Notify React that data changed (call after mutating records directly). */
  emit() { this.version++; this.listeners.forEach((l) => l()); }

  private persist() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(this.data)); } catch (e) { console.warn('Storage unavailable', e); }
  }
  /** Persist and notify. */
  save() { this.persist(); this.emit(); }
  reset() { this.data = buildSeed(); this.save(); }

  all<C extends Collection>(col: C): RecordOf<C>[] { return (this.data[col] || []) as RecordOf<C>[]; }
  get<C extends Collection>(col: C, id: string | null | undefined): RecordOf<C> | undefined {
    return id ? this.all(col).find((r) => r.id === id) : undefined;
  }
  nextId(col: Collection, prefix: string, width = 4): string {
    const max = this.all(col).reduce((m, r) => { const n = parseInt(String(r.id).replace(/\D/g, ''), 10); return isNaN(n) ? m : Math.max(m, n); }, 0);
    return prefix + String(max + 1).padStart(width, '0');
  }

  insert<C extends Collection>(col: C, rec: RecordOf<C>, label?: string): RecordOf<C> {
    (this.data[col] as RecordOf<C>[]).unshift(rec);
    const r = rec as Record<string, unknown>;
    this.log('Created', col, rec.id, label || String(r.name || r.title || rec.id));
    return rec;
  }
  update<C extends Collection>(col: C, id: string, patch: Partial<RecordOf<C>>, label?: string, action = 'Updated'): RecordOf<C> | null {
    const rec = this.get(col, id);
    if (!rec) return null;
    Object.assign(rec, patch);
    const r = rec as Record<string, unknown>;
    this.log(action, col, id, label || String(r.name || r.title || id));
    return rec;
  }
  remove(col: Collection, ids: string | string[], label?: string) {
    const list = ([] as string[]).concat(ids);
    (this.data as unknown as Record<string, { id: string }[]>)[col] = this.all(col).filter((r) => !list.includes(r.id));
    this.log('Deleted', col, list.length > 1 ? `${list.length} records` : list[0], label || (list.length > 1 ? 'Bulk delete' : ''));
  }
  /** Append to the audit log, then persist + notify. */
  log(action: string, module: string, record?: string, detail?: string) {
    if (!this.data.audit) this.data.audit = [];
    const entry: AuditEntry = {
      id: this.nextId('audit', 'AUD', 5), at: new Date().toISOString(), user: this.actor() || 'System',
      action, module, record: record || '—', detail: detail || '',
    };
    this.data.audit.unshift(entry);
    if (this.data.audit.length > 1000) this.data.audit.length = 1000;
    this.save();
  }

  program(id: string | null | undefined): Program | undefined { return this.get('programs', id); }
  location(id: string | null | undefined): School | undefined { return this.get('schools', id); }
  locationName(id: string | null | undefined): string { return this.location(id)?.name ?? '—'; }
}

export const db = new Database();

/** Subscribe a component to database changes; returns the db and its version (use it in memo deps). */
export function useDb() {
  const version = useSyncExternalStore(db.subscribe, db.getVersion);
  return { db, data: db.data, version };
}
