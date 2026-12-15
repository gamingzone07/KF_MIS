/* ==========================================================================
   Core — utilities, data store (localStorage), auth & permissions, theme
   ========================================================================== */
(function () {
  /* ---------------- Util ---------------- */
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const Util = {
    MONTHS, MONTHS_FULL,
    esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
    date(iso) { if (!iso) return '—'; const [y, m, d] = iso.slice(0, 10).split('-'); return `${d} ${MONTHS[+m - 1]} ${y}`; },
    dateTime(iso) { if (!iso) return '—'; const d = new Date(iso); return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; },
    ago(iso) {
      const s = (Date.now() - new Date(iso).getTime()) / 1000;
      if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago';
      if (s < 86400) return Math.floor(s / 3600) + ' h ago'; if (s < 86400 * 30) return Math.floor(s / 86400) + ' d ago';
      return Util.date(iso);
    },
    monthKey(iso) { return iso ? iso.slice(0, 7) : ''; },
    monthLabel(key) { if (!key) return ''; const [y, m] = key.split('-'); return `${MONTHS[+m - 1]} ${y}`; },
    today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
    num(n) { return (Number(n) || 0).toLocaleString('en-IN'); },
    money(n) { return '₹' + (Number(n) || 0).toLocaleString('en-IN'); },
    moneyShort(n) {
      n = Number(n) || 0;
      if (n >= 1e7) return '₹' + (n / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
      if (n >= 1e5) return '₹' + (n / 1e5).toFixed(1).replace(/\.0$/, '') + ' L';
      return Util.money(n);
    },
    pct(a, b, d = 1) { return b ? ((a / b) * 100).toFixed(d).replace(/\.0$/, '') + '%' : '0%'; },
    initials(name) { return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase(); },
    avatarColor(name) { const c = ['#c2410c', '#2a67c2', '#b7791f', '#8a4fbf', '#b8454f', '#5b6472', '#4a3aa7', '#a0602a']; let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return c[h % c.length]; },
    sum(arr, fn) { return arr.reduce((a, x) => a + (Number(fn(x)) || 0), 0); },
    groupBy(arr, fn) { return arr.reduce((m, x) => { const k = fn(x); (m[k] = m[k] || []).push(x); return m; }, {}); },
    uniq(arr) { return [...new Set(arr)]; },
    debounce(fn, ms = 200) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; },
    qs(name) { return new URLSearchParams(location.search).get(name); },
    h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; },
    fyMonths() { return ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']; },
  };

  /* ---------------- Store ---------------- */
  const DB_KEY = 'kf_crm_db_v5';
  try { ['kf_crm_db_v1', 'kf_crm_db_v2', 'kf_crm_db_v3', 'kf_crm_db_v4'].forEach((k) => localStorage.removeItem(k)); } catch (e) { } // drop older datasets
  const Store = {
    data: null,
    load() {
      try {
        const raw = localStorage.getItem(DB_KEY);
        this.data = raw ? JSON.parse(raw) : Seed.build();
        if (!raw) this.save();
      } catch (e) { this.data = Seed.build(); }
      return this.data;
    },
    save() { try { localStorage.setItem(DB_KEY, JSON.stringify(this.data)); } catch (e) { console.warn('Storage unavailable', e); } },
    reset() { this.data = Seed.build(); this.save(); },
    all(col) { return this.data[col] || []; },
    get(col, id) { return this.all(col).find((r) => r.id === id); },
    nextId(col, prefix, width = 4) {
      const max = this.all(col).reduce((m, r) => { const n = parseInt(String(r.id).replace(/\D/g, ''), 10); return isNaN(n) ? m : Math.max(m, n); }, 0);
      return prefix + String(max + 1).padStart(width, '0');
    },
    insert(col, rec, label) {
      this.data[col].unshift(rec); this.save();
      this.log('Created', col, rec.id, label || rec.name || rec.title || rec.id);
      return rec;
    },
    update(col, id, patch, label, action = 'Updated') {
      const rec = this.get(col, id); if (!rec) return null;
      Object.assign(rec, patch); this.save();
      this.log(action, col, id, label || rec.name || rec.title || id);
      return rec;
    },
    remove(col, ids, label) {
      ids = [].concat(ids);
      this.data[col] = this.all(col).filter((r) => !ids.includes(r.id)); this.save();
      this.log('Deleted', col, ids.length > 1 ? `${ids.length} records` : ids[0], label || (ids.length > 1 ? 'Bulk delete' : ''));
    },
    log(action, module, record, detail) {
      if (!this.data.audit) this.data.audit = [];
      const u = Auth.user();
      this.data.audit.unshift({ id: this.nextId('audit', 'AUD', 5), at: new Date().toISOString(), user: u ? u.name : 'System', action, module, record: record || '—', detail: detail || '' });
      if (this.data.audit.length > 1000) this.data.audit.length = 1000;
      this.save();
    },
    program(id) { return this.get('programs', id); },
    location(id) { return this.get('schools', id); },
    locationName(id) { const l = this.get('schools', id); return l ? l.name : '—'; },
  };

  /* ---------------- Auth ---------------- */
  const SESSION_KEY = 'kf_crm_session';
  const Auth = {
    user() {
      try { const id = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY); return id && Store.data ? Store.get('users', id) : null; } catch (e) { return null; }
    },
    login(email, password, remember) {
      const u = Store.all('users').find((x) => x.email.toLowerCase() === String(email).trim().toLowerCase());
      if (!u || u.password !== password) return { ok: false, error: 'Invalid email or password.' };
      if (u.status !== 'Active') return { ok: false, error: 'This account is inactive. Contact your administrator.' };
      try { sessionStorage.setItem(SESSION_KEY, u.id); if (remember) localStorage.setItem(SESSION_KEY, u.id); } catch (e) { }
      u.lastLogin = new Date().toISOString(); Store.save();
      Store.log('Login', 'auth', '—', 'Signed in');
      return { ok: true, user: u };
    },
    logout() { try { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); } catch (e) { } },
    role() { const u = this.user(); return u ? Store.get('roles', u.role) : null; },
    can(module, action = 'view') { const r = this.role(); return !!(r && r.permissions[module] && r.permissions[module][action]); },
    /** program ids the user may see ([] in user record = all programs) */
    programIds() { const u = this.user(); const all = Store.all('programs').map((p) => p.id); if (!u || !u.programs || !u.programs.length) return all; return u.programs.filter((p) => all.includes(p)); },
    programs() { const ids = this.programIds(); return Store.all('programs').filter((p) => ids.includes(p.id)); },
    inScope(rec) { return !rec.program || this.programIds().includes(rec.program); },
    scoped(col) { return Store.all(col).filter((r) => this.inScope(r)); },
    firstAllowedPage() {
      const order = ['dashboard', 'activities', 'beneficiaries', 'reflections', 'donors', 'reports', 'programs', 'schools', 'users', 'roles', 'audit', 'settings'];
      return order.find((m) => this.can(m, 'view')) || null;
    },
  };

  /* ---------------- Theme ---------------- */
  // Four themes: 'karunodaya' (website marigold — default), 'karunodaya-dark', 'light' (teal), 'dark' (teal)
  const THEME_KEY = 'kf_theme';
  const THEMES = [
    { id: 'karunodaya', label: 'Karunodaya', hint: 'Marigold & cream — matches the website' },
    { id: 'karunodaya-dark', label: 'Karunodaya Dark', hint: 'Website marigold on charcoal' },
    { id: 'light', label: 'Light', hint: 'Clean teal on white' },
    { id: 'dark', label: 'Dark', hint: 'Teal accents on dark grey' },
  ];
  const Theme = {
    list: THEMES,
    get() { try { const t = localStorage.getItem(THEME_KEY); return THEMES.some((x) => x.id === t) ? t : 'karunodaya'; } catch (e) { return 'karunodaya'; } },
    set(t) {
      try { localStorage.setItem(THEME_KEY, t); } catch (e) { }
      this.apply(); document.dispatchEvent(new CustomEvent('themechange'));
    },
    apply() { document.documentElement.setAttribute('data-theme', this.get()); },
    isDark() { return this.get() === 'dark' || this.get() === 'karunodaya-dark'; },
    next() { const i = THEMES.findIndex((x) => x.id === this.get()); return THEMES[(i + 1) % THEMES.length].id; },
  };
  Theme.apply();

  /* ---------------- Date ranges ----------------
     A selection is { preset, from?, to? } (custom uses from/to as YYYY-MM-DD).
     resolve() turns it into concrete dates + labels; contains() tests a record date. */
  const pad2 = (n) => String(n).padStart(2, '0');
  const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const fyStartMonth = () => { const m = MONTHS_FULL.indexOf((Store.data && Store.data.org && Store.data.org.fyStart) || 'April'); return m < 0 ? 3 : m; };
  const DateRange = {
    presets: [
      { id: 'today', label: 'Today' },
      { id: 'week', label: 'This week' },
      { id: 'last7', label: 'Last 7 days' },
      { id: 'month', label: 'This month' },
      { id: 'lastmonth', label: 'Last month' },
      { id: 'last30', label: 'Last 30 days' },
      { id: 'quarter', label: 'This quarter' },
      { id: 'lastquarter', label: 'Last quarter' },
      { id: 'fy', label: 'This financial year' },
      { id: 'lastfy', label: 'Last financial year' },
      { id: 'year', label: 'This calendar year' },
      { id: 'all', label: 'All time' },
    ],
    iso: isoOf,
    fyLabel(startYear) { return `FY ${startYear}-${String(startYear + 1).slice(2)}`; },
    resolve(sel) {
      sel = sel || { preset: 'all' };
      const now = new Date(); now.setHours(0, 0, 0, 0);
      const y = now.getFullYear(), m = now.getMonth();
      const fsm = fyStartMonth();
      const fyY = m >= fsm ? y : y - 1;
      const qStart = Math.floor(m / 3) * 3;
      let from = null, to = null, label = '';
      switch (sel.preset) {
        case 'today': from = to = now; label = 'Today'; break;
        case 'week': { const dow = (now.getDay() + 6) % 7; from = addDays(now, -dow); to = addDays(from, 6); label = 'This week'; break; }
        case 'last7': from = addDays(now, -6); to = now; label = 'Last 7 days'; break;
        case 'month': from = new Date(y, m, 1); to = new Date(y, m + 1, 0); label = `${MONTHS_FULL[m]} ${y}`; break;
        case 'lastmonth': from = new Date(y, m - 1, 1); to = new Date(y, m, 0); label = `${MONTHS_FULL[from.getMonth()]} ${from.getFullYear()}`; break;
        case 'last30': from = addDays(now, -29); to = now; label = 'Last 30 days'; break;
        case 'quarter': case 'lastquarter': {
          const qs = sel.preset === 'quarter' ? qStart : qStart - 3;
          from = new Date(y, qs, 1); to = new Date(y, qs + 3, 0);
          const fq = Math.floor((((from.getMonth() - fsm) + 12) % 12) / 3) + 1;
          const fyOfQ = from.getMonth() >= fsm ? from.getFullYear() : from.getFullYear() - 1;
          label = `Q${fq} ${this.fyLabel(fyOfQ)}`; break;
        }
        case 'fy': from = new Date(fyY, fsm, 1); to = new Date(fyY + 1, fsm, 0); label = this.fyLabel(fyY); break;
        case 'lastfy': from = new Date(fyY - 1, fsm, 1); to = new Date(fyY, fsm, 0); label = this.fyLabel(fyY - 1); break;
        case 'year': from = new Date(y, 0, 1); to = new Date(y, 11, 31); label = `Year ${y}`; break;
        case 'custom': from = sel.from ? new Date(sel.from + 'T00:00') : null; to = sel.to ? new Date(sel.to + 'T00:00') : null; label = 'Custom range'; break;
        default: label = 'All time';
      }
      const f = from ? isoOf(from) : null, t = to ? isoOf(to) : null;
      const span = f && t ? (f === t ? Util.date(f) : `${Util.date(f)} – ${Util.date(t)}`) : f ? `From ${Util.date(f)}` : t ? `Until ${Util.date(t)}` : 'No date limit';
      return { preset: sel.preset || 'all', from: f, to: t, label, span, text: sel.preset === 'custom' ? span : `${label}${f ? ` (${span})` : ''}` };
    },
    contains(r, date) { if (!date) return !r.from && !r.to; const d = String(date).slice(0, 10); return (!r.from || d >= r.from) && (!r.to || d <= r.to); },
    /** Same-length period immediately before r (for "vs previous period"). */
    previous(r) {
      if (!r.from || !r.to) return null;
      const f = new Date(r.from + 'T00:00'), t = new Date(r.to + 'T00:00');
      // whole calendar months (month / quarter / FY / year) → shift by the same number of months
      if (f.getDate() === 1 && addDays(t, 1).getDate() === 1) {
        const n = (t.getFullYear() - f.getFullYear()) * 12 + t.getMonth() - f.getMonth() + 1;
        return { from: isoOf(new Date(f.getFullYear(), f.getMonth() - n, 1)), to: isoOf(new Date(f.getFullYear(), f.getMonth(), 0)) };
      }
      const days = Math.round((t - f) / 864e5) + 1;
      return { from: isoOf(addDays(f, -days)), to: isoOf(addDays(f, -1)) };
    },
    /** Fill open ends of a range from the data itself (e.g. "All time"). */
    clamp(r, dates, capToday = true) {
      const ds = dates.filter(Boolean).map((d) => String(d).slice(0, 10)).sort();
      const from = r.from || ds[0] || Util.today();
      let to = r.to || ds[ds.length - 1] || Util.today();
      // don't chart empty future periods (e.g. rest of the financial year)
      if (capToday && to > Util.today() && from <= Util.today()) to = Util.today();
      return { ...r, from, to };
    },
    /** Time buckets for charts: daily ≤ 31 days, weekly ≤ 120 days, else monthly. */
    buckets(r) {
      const f = new Date(r.from + 'T00:00'), t = new Date(r.to + 'T00:00');
      const days = Math.round((t - f) / 864e5) + 1;
      const out = [];
      if (days <= 31) {
        for (let d = f; d <= t; d = addDays(d, 1)) out.push({ key: isoOf(d), from: isoOf(d), to: isoOf(d), label: `${pad2(d.getDate())} ${MONTHS[d.getMonth()]}` });
        return { unit: 'day', list: out };
      }
      if (days <= 120) {
        let d = addDays(f, -((f.getDay() + 6) % 7));
        for (; d <= t; d = addDays(d, 7)) { const e = addDays(d, 6); out.push({ key: isoOf(d), from: isoOf(d < f ? f : d), to: isoOf(e > t ? t : e), label: `Wk of ${pad2(d.getDate())} ${MONTHS[d.getMonth()]}` }); }
        return { unit: 'week', list: out };
      }
      for (let d = new Date(f.getFullYear(), f.getMonth(), 1); d <= t; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
        const e = new Date(d.getFullYear(), d.getMonth() + 1, 0);
        out.push({ key: isoOf(d).slice(0, 7), from: isoOf(d < f ? f : d), to: isoOf(e > t ? t : e), label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}` });
      }
      return { unit: 'month', list: out };
    },
  };

  Store.load();
  window.DateRange = DateRange;
  window.Util = Util; window.Store = Store; window.Auth = Auth; window.Theme = Theme;
})();
