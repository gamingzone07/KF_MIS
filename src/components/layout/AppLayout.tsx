/* ==========================================================================
   App shell — sidebar + topbar around every module page. Redirects to the
   sign-in page when nobody is signed in.
   ========================================================================== */
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { db, useDb } from '@/store/db';
import { auth, useAuth } from '@/store/auth';
import { THEMES, theme, useTheme } from '@/store/theme';
import { storage } from '@/lib/util';
import { LABELS, NAV, PROGRAM_DASHBOARDS, href } from '@/config/nav';
import { ACTIVE_PROGRAMS } from '@/config/programs';
import { Icon, Logo } from '@/components/ui/Icon';
import { Avatar, ProgramChip } from '@/components/ui/display';
import { Dropdown } from '@/components/ui/Dropdown';
import { toast } from '@/components/ui/toast';
import { openDialog } from '@/components/ui/dialogs';
import { buildNotifications, FOCUS_KEY, readSet, saveRead } from './notifications';
import { ChangePasswordDialog, ProfileDrawer } from './AccountDialogs';
import type { ModuleKey } from '@/types/models';

const SB_KEY = 'kf_sidebar_collapsed';
const isMobile = () => window.matchMedia('(max-width: 1024px)').matches;

export function AppLayout() {
  useDb();
  useAuth();
  const user = auth.user();
  const location = useLocation();
  const moduleKey = location.pathname.split('/')[1] as ModuleKey;

  // close the mobile drawer on navigation
  useEffect(() => { document.body.classList.remove('nav-open'); }, [location.pathname]);

  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(moduleKey || '')}`} replace />;
  return (
    <div className="app-shell">
      <Sidebar moduleKey={moduleKey} />
      <div className="scrim" onClick={() => document.body.classList.remove('nav-open')} />
      <div className="main">
        <Topbar moduleKey={moduleKey} />
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

/* ---------------- sidebar ---------------- */
function useSidebar() {
  const [collapsed, setCollapsedState] = useState(() => storage.get(SB_KEY) === '1');
  useEffect(() => { document.documentElement.classList.toggle('sb-collapsed', collapsed); }, [collapsed]);
  const toggle = useCallback(() => {
    if (isMobile()) document.body.classList.toggle('nav-open');
    else setCollapsedState((c) => { storage.set(SB_KEY, c ? '0' : '1'); return !c; });
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); toggle(); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [toggle]);
  return { collapsed, toggle };
}
// shared between Sidebar (collapse button) and Topbar (menu button)
let toggleNav = () => {};

function Sidebar({ moduleKey }: { moduleKey: ModuleKey }) {
  const { collapsed, toggle } = useSidebar();
  toggleNav = toggle;
  const role = auth.role();
  const org = db.data.org;
  const [tip, setTip] = useState<{ text: string; top: number; left: number } | null>(null);
  const showTip = (e: React.MouseEvent<HTMLElement>, text: string) => {
    if (!document.documentElement.classList.contains('sb-collapsed') || isMobile()) return;
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ text, top: r.top + r.height / 2, left: r.right + 10 });
  };
  const allPrograms = auth.programs().length > 1 && auth.programs().length === ACTIVE_PROGRAMS.length;
  // program-specific dashboards (e.g. AGP) as sub-links of Dashboard; an AGP-only user's Dashboard already is the AGP one
  const { search } = useLocation();
  const currentProgram = new URLSearchParams(search).get('program');
  const programLinks = auth.programIds().length > 1 ? PROGRAM_DASHBOARDS.filter((d) => auth.programIds().includes(d.program)) : [];
  const onProgramDash = moduleKey === 'dashboard' && programLinks.some((d) => d.program === currentProgram);

  return (
    <aside className="sidebar" aria-label="Main navigation">
      <div className="sidebar-brand">
        <div className="brand-mark"><Logo /></div>
        <div className="brand-text"><strong>{org.name}</strong><span>NGO CRM · MIS</span></div>
      </div>
      <nav className="sidebar-nav" onScroll={() => setTip(null)}>
        {NAV.map((g) => {
          const items = g.items.filter((i) => auth.can(i.key, 'view'));
          if (!items.length) return null;
          return (
            <div className="nav-group" key={g.group}>
              <div className="nav-group-label">{g.group}</div>
              {items.map((i) => (
                <Fragment key={i.key}>
                  <NavLink to={href(i.key)} className={() => `nav-link ${i.key === moduleKey && !(i.key === 'dashboard' && onProgramDash) ? 'active' : ''}`}
                    data-label={i.label} onMouseEnter={(e) => showTip(e, i.label)} onMouseLeave={() => setTip(null)}>
                    <Icon name={i.key} /><span>{i.label}</span>
                  </NavLink>
                  {i.key === 'dashboard' && programLinks.map((d) => (
                    <NavLink key={d.program} to={href('dashboard', { program: d.program })}
                      className={() => `nav-link nav-sub ${moduleKey === 'dashboard' && currentProgram === d.program ? 'active' : ''}`}
                      data-label={d.label} onMouseEnter={(e) => showTip(e, d.label)} onMouseLeave={() => setTip(null)}>
                      <Icon name="chart" /><span>{d.label}</span>
                    </NavLink>
                  ))}
                </Fragment>
              ))}
            </div>
          );
        })}
      </nav>
      <div className="sidebar-foot">
        <div className="sf-text">
          Signed in as <strong style={{ color: 'var(--ink-2)' }}>{role ? role.name : '—'}</strong>
          <div className="scope">{allPrograms ? <span className="chip">All programs</span> : auth.programs().map((p) => <ProgramChip key={p.id} id={p.id} />)}</div>
        </div>
        <button className="btn btn-ghost btn-icon btn-sm sb-collapse" type="button" onClick={toggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} title={`${collapsed ? 'Expand' : 'Collapse'} sidebar (Ctrl+B)`}
          onMouseEnter={(e) => showTip(e, collapsed ? 'Expand sidebar' : 'Collapse sidebar')} onMouseLeave={() => setTip(null)}>
          <Icon name={collapsed ? 'panelOpen' : 'panelClose'} />
        </button>
      </div>
      {/* floating labels for the icon-only rail (a CSS tooltip would be clipped by the scrolling nav) */}
      <div className={`sb-tip ${tip ? 'show' : ''}`} role="tooltip" style={tip ? { top: tip.top, left: tip.left } : undefined}>{tip?.text}</div>
    </aside>
  );
}

/* ---------------- topbar ---------------- */
function Topbar({ moduleKey }: { moduleKey: ModuleKey }) {
  const user = auth.user()!;
  const role = auth.role();
  const org = db.data.org;
  const navigate = useNavigate();

  const { search } = useLocation();
  const programDash = moduleKey === 'dashboard' ? PROGRAM_DASHBOARDS.find((d) => d.program === new URLSearchParams(search).get('program')) : undefined;
  const crumb = programDash ? programDash.label : LABELS[moduleKey] || '';

  const logout = () => { db.log('Logout', 'auth', '—', 'Signed out'); auth.logout(); navigate('/login'); };

  return (
    <header className="topbar">
      <button className="btn btn-ghost btn-icon menu-toggle" aria-label="Toggle navigation" title="Open navigation" onClick={() => toggleNav()}><Icon name="menu" /></button>
      <div className="crumbs">
        <span>{org.short || 'KF'} CRM</span><Icon name="chevronRight" /><strong>{crumb}</strong>
        <span className="badge warn plain mock-tag" title="Sample data, except AGP centres and girls’ records (real) — see the README">Mock data</span>
      </div>
      <div className="topbar-spacer" />
      <GlobalSearch />
      <ThemeMenu />
      <NotificationsMenu />
      <Dropdown trigger={(p) => (
        <button className="user-btn" aria-label="Account menu" {...p}>
          <Avatar name={user.name} />
          <span className="u-meta"><strong>{user.name}</strong><span>{role ? role.name : ''}</span></span>
          <Icon name="chevronDown" />
        </button>
      )}>
        <div className="menu-head"><strong>{user.name}</strong><div className="muted" style={{ fontSize: 12 }}>{user.email}</div></div>
        <button className="menu-item" onClick={() => openDialog((close) => <ProfileDrawer onClose={close} />)}><Icon name="user" />My profile</button>
        <button className="menu-item" onClick={() => openDialog((close) => <ChangePasswordDialog onClose={close} />)}><Icon name="key" />Change password</button>
        <Link className="menu-item" to="/login?switch=1"><Icon name="users" />Switch demo user</Link>
        <div className="menu-sep" />
        <button className="menu-item danger" onClick={logout}><Icon name="logout" />Sign out</button>
      </Dropdown>
    </header>
  );
}

function ThemeMenu() {
  const current = useTheme();
  return (
    <Dropdown trigger={(p) => <button className="btn btn-ghost btn-icon theme-btn" aria-label="Change theme" title="Theme" {...p}><Icon name="palette" /></button>}>
      <div className="menu-head"><strong>Theme</strong></div>
      {THEMES.map((t) => (
        <button key={t.id} className="menu-item theme-opt" role="menuitemradio" aria-checked={current === t.id} onClick={() => theme.set(t.id)}>
          <span className={`theme-dot td-${t.id}`} />
          <span style={{ flex: 1 }}><strong style={{ display: 'block', fontWeight: 600 }}>{t.label}</strong><small className="muted">{t.hint}</small></span>
          {current === t.id && <Icon name="check" />}
        </button>
      ))}
    </Dropdown>
  );
}

function NotificationsMenu() {
  const notes = buildNotifications();
  const [read, setRead] = useState(readSet);
  const location = useLocation();
  const unread = notes.filter((n) => !read.has(n.id)).length;
  const markAll = () => { const r = readSet(); notes.forEach((n) => r.add(n.id)); saveRead(r); setRead(new Set(r)); toast('All notifications marked as read'); };

  return (
    <Dropdown menuClassName="notif-menu" onOpen={() => setRead(readSet())} trigger={(p) => (
      <button className="btn btn-ghost btn-icon bell" aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`} {...p}>
        <Icon name="bell" />
        {unread > 0 && <span className="pip">{unread > 9 ? '9+' : unread}</span>}
      </button>
    )}>
      <div className="menu-head notif-head" onClick={(e) => e.stopPropagation()}>
        <strong>Notifications</strong>
        {unread ? <button className="btn btn-ghost btn-sm" onClick={markAll}>Mark all as read</button> : <span className="muted" style={{ fontSize: 12 }}>All read</span>}
      </div>
      {notes.length ? notes.map((n) => (
        <Link key={n.id} className={`notif menu-item ${read.has(n.id) ? 'read' : 'unread'}`} to={n.link} onClick={() => {
          const r = readSet(); r.add(n.id); saveRead(r); setRead(new Set(r));
          storage.set(FOCUS_KEY, JSON.stringify({ id: n.id, text: n.text }), true);
          if (n.link.split('?')[0] === location.pathname) toast('Opening…', 'info');
        }}>
          <span className={`notif-ic ${n.tone}`}><Icon name={n.icon} /></span>
          <span className="notif-txt">{n.text}<small>{n.sub}</small></span>
          <Icon name="chevronRight" />
        </Link>
      )) : (
        <div className="notif-empty"><Icon name="checkCircle" /><strong>You're all caught up</strong><span>Nothing needs your attention right now.</span></div>
      )}
    </Dropdown>
  );
}

interface Hit { t: string; s: string; l: string }
function GlobalSearch() {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const s = q.trim().toLowerCase();
      if (s.length < 2) return setHits(null);
      const out: Hit[] = [];
      if (auth.can('beneficiaries')) auth.scoped('beneficiaries').filter((b) => b.name.toLowerCase().includes(s) || b.id.toLowerCase().includes(s) || (b.rollCode || '').toLowerCase().includes(s)).slice(0, 5).forEach((b) => out.push({ t: b.rollCode ? `${b.name} · ${b.rollCode}` : b.name, s: `Beneficiary · ${db.locationName(b.location)}`, l: href('beneficiaries', { id: b.id }) }));
      if (auth.can('schools')) auth.scoped('schools').filter((x) => x.name.toLowerCase().includes(s)).slice(0, 4).forEach((x) => out.push({ t: x.name, s: `${x.type} · ${x.block}`, l: href('schools', { id: x.id }) }));
      if (auth.can('donors')) db.all('donors').filter((d) => d.name.toLowerCase().includes(s)).slice(0, 3).forEach((d) => out.push({ t: d.name, s: `Donor · ${d.type}`, l: href('donors', { id: d.id }) }));
      if (auth.can('users')) db.all('users').filter((u) => u.name.toLowerCase().includes(s)).slice(0, 3).forEach((u) => out.push({ t: u.name, s: `User · ${u.email}`, l: href('users', { id: u.id }) }));
      setHits(out);
    }, 150);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    if (!hits) return;
    const onDoc = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setHits(null); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [hits]);

  return (
    <div className="topbar-search" ref={wrap}>
      <Icon name="search" />
      <input type="search" placeholder="Search girls, roll codes, centres…" aria-label="Global search" value={q}
        onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { setQ(''); setHits(null); } }} />
      <div className={`menu search-results ${hits ? 'open' : ''}`}>
        {hits && (hits.length ? hits.map((h) => (
          <Link key={h.l} className="menu-item" to={h.l} onClick={() => { setHits(null); setQ(''); }}>
            <span><strong style={{ display: 'block', fontWeight: 600 }}>{h.t}</strong><small className="muted">{h.s}</small></span>
          </Link>
        )) : <div className="muted" style={{ padding: 10 }}>No matches</div>)}
      </div>
    </div>
  );
}
