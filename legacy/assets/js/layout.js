/* ==========================================================================
   Layout — builds the sidebar + topbar around each module page, guards the
   page by login and role permission, and wires theme / user / notifications.
   Usage (in every module page):  if (App.init('beneficiaries')) { ...page code... }
   ========================================================================== */
(function () {
  const { icon, esc } = { icon: UI.icon, esc: Util.esc };
  const NAV = [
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
  const LABELS = {}; NAV.forEach((g) => g.items.forEach((i) => (LABELS[i.key] = i.label)));
  const href = (key) => `../${key}/${key}.html`;
  const ROOT = '../../index.html';

  /* Notifications — each has a stable id (includes the count/date so a change re-surfaces it),
     a deep link to the exact records, and read/unread state remembered per user. */
  function notifications() {
    const out = [];
    const link = (mod, q, id) => `${href(mod)}?${q}${q ? '&' : ''}nt=${encodeURIComponent(id)}`;
    const pending = Auth.scoped('activities').filter((a) => a.status === 'Submitted').length;
    if (pending && Auth.can('activities', 'edit')) out.push({ id: `verify-${pending}`, icon: 'activities', tone: 'info', text: `${pending} field activity entries awaiting verification`, sub: 'Field Activities · review and verify', link: link('activities', 'status=Submitted', `verify-${pending}`) });
    const drafts = Auth.scoped('activities').filter((a) => a.status === 'Draft').length;
    if (drafts && Auth.can('activities', 'view')) out.push({ id: `drafts-${drafts}`, icon: 'edit', tone: 'warn', text: `${drafts} activity entries still in draft`, sub: 'Field Activities · submit or complete them', link: link('activities', 'status=Draft', `drafts-${drafts}`) });
    if (Auth.can('donors', 'view')) {
      const soon = Store.all('grants').filter((g) => g.status === 'Active' && g.nextReport && g.nextReport >= Util.today() && (new Date(g.nextReport) - new Date()) / 864e5 <= 30)
        .sort((a, b) => a.nextReport.localeCompare(b.nextReport));
      soon.forEach((g) => {
        const days = Math.ceil((new Date(g.nextReport) - new Date(Util.today())) / 864e5);
        const id = `report-${g.id}-${g.nextReport}`;
        out.push({ id, icon: 'donors', tone: days <= 14 ? 'warn' : 'info', text: `Donor report due ${days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`} — ${g.title}`, sub: `Donors & Grants · due ${Util.date(g.nextReport)}`, link: link('donors', `tab=grants&id=${g.id}`, id) });
      });
    }
    const follow = Auth.scoped('reflections').filter((r) => r.followUp === 'Yes').length;
    if (follow && Auth.can('reflections', 'view')) out.push({ id: `followup-${follow}`, icon: 'reflections', tone: 'warn', text: `${follow} sessions flagged for follow-up`, sub: 'Session Reflections · close them once done', link: link('reflections', 'followUp=Yes', `followup-${follow}`) });
    return out;
  }
  const NOTIF_KEY = () => `kf_notif_read_${(Auth.user() || {}).id}`;
  const readSet = () => { try { return new Set(JSON.parse(localStorage.getItem(NOTIF_KEY()) || '[]')); } catch (e) { return new Set(); } };
  const saveRead = (set) => { try { localStorage.setItem(NOTIF_KEY(), JSON.stringify([...set].slice(-200))); } catch (e) { } };

  /* Banner on the page a notification opened, so it's obvious what is being shown */
  function notificationBanner(content) {
    const nt = Util.qs('nt'); if (!nt) return;
    let info = null; try { info = JSON.parse(sessionStorage.getItem('kf_notif_focus') || 'null'); } catch (e) { }
    const title = info && info.id === nt ? info.text : 'Opened from a notification';
    const clean = location.pathname.split('/').pop();
    const bar = Util.h(`<div class="focus-banner" role="status">${UI.icon('bell')}<span><strong>From notification</strong>${esc(title)}</span>
      <a class="btn btn-sm btn-ghost" href="${clean}">Show everything</a><button class="btn btn-ghost btn-icon btn-sm" aria-label="Dismiss">${UI.icon('x')}</button></div>`);
    bar.querySelector('button').addEventListener('click', () => bar.remove());
    content.prepend(bar);
    try { sessionStorage.removeItem('kf_notif_focus'); } catch (e) { }
  }

  function init(moduleKey, { title } = {}) {
    const user = Auth.user();
    if (!user) { location.replace(`${ROOT}?next=${encodeURIComponent(moduleKey)}`); return false; }
    const role = Auth.role();
    const org = Store.data.org;
    const content = document.querySelector('main.content');

    const shell = Util.h(`<div class="app-shell">
      <aside class="sidebar" aria-label="Main navigation">
        <div class="sidebar-brand"><div class="brand-mark">${UI.logo()}</div><div class="brand-text"><strong>${esc(org.name)}</strong><span>NGO CRM · MIS</span></div></div>
        <nav class="sidebar-nav">${NAV.map((g) => {
          const items = g.items.filter((i) => Auth.can(i.key, 'view'));
          if (!items.length) return '';
          return `<div class="nav-group"><div class="nav-group-label">${esc(g.group)}</div>${items.map((i) => `<a class="nav-link ${i.key === moduleKey ? 'active' : ''}" href="${href(i.key)}" data-label="${esc(i.label)}" ${i.key === moduleKey ? 'aria-current="page"' : ''}>${icon(i.key)}<span>${esc(i.label)}</span></a>`).join('')}</div>`;
        }).join('')}</nav>
        <div class="sidebar-foot"><div class="sf-text">Signed in as <strong style="color:var(--ink-2)">${esc(role ? role.name : '—')}</strong>
          <div class="scope">${Auth.programs().length === Store.all('programs').length ? '<span class="chip">All programs</span>' : Auth.programs().map((p) => UI.programChip(p.id)).join('')}</div></div>
          <button class="btn btn-ghost btn-icon btn-sm sb-collapse" type="button" aria-label="Collapse sidebar" title="Collapse sidebar (Ctrl+B)">${icon('panelClose')}</button></div>
      </aside>
      <div class="scrim"></div>
      <div class="main">
        <header class="topbar">
          <button class="btn btn-ghost btn-icon menu-toggle" aria-label="Toggle navigation" title="Open navigation">${icon('menu')}</button>
          <div class="crumbs"><span>${esc(org.short || 'KF')} CRM</span>${icon('chevronRight')}<strong>${esc(title || LABELS[moduleKey] || '')}</strong><span class="badge warn plain mock-tag" title="All records are temporary sample data for this mockup">Mock data</span></div>
          <div class="topbar-spacer"></div>
          <div class="topbar-search"><svg class="icon" viewBox="0 0 24 24">${''}</svg><input type="search" placeholder="Search beneficiaries, schools, donors…" aria-label="Global search"></div>
          <button class="btn btn-ghost btn-icon theme-btn" aria-label="Change theme" title="Theme">${icon('palette')}</button>
          <button class="btn btn-ghost btn-icon bell" aria-label="Notifications">${icon('bell')}</button>
          <button class="user-btn" aria-label="Account menu">${UI.avatar(user.name)}<span class="u-meta"><strong>${esc(user.name)}</strong><span>${esc(role ? role.name : '')}</span></span>${icon('chevronDown')}</button>
        </header>
      </div>
    </div>`);
    shell.querySelector('.topbar-search svg').outerHTML = icon('search');
    document.body.prepend(shell);
    shell.querySelector('.main').appendChild(content);

    // navigation: collapsible rail on desktop, slide-out drawer on small screens
    const SB_KEY = 'kf_sidebar_collapsed';
    const mobile = () => window.matchMedia('(max-width: 1024px)').matches;
    const collapseBtn = shell.querySelector('.sb-collapse');
    const setCollapsed = (on, save = true) => {
      document.documentElement.classList.toggle('sb-collapsed', on);
      collapseBtn.innerHTML = icon(on ? 'panelOpen' : 'panelClose');
      collapseBtn.setAttribute('aria-label', on ? 'Expand sidebar' : 'Collapse sidebar');
      collapseBtn.title = `${on ? 'Expand' : 'Collapse'} sidebar (Ctrl+B)`;
      collapseBtn.setAttribute('aria-expanded', String(!on));
      if (save) try { localStorage.setItem(SB_KEY, on ? '1' : '0'); } catch (e) { }
    };
    let saved = false; try { saved = localStorage.getItem(SB_KEY) === '1'; } catch (e) { }
    setCollapsed(saved, false);
    const toggleNav = () => (mobile() ? document.body.classList.toggle('nav-open') : setCollapsed(!document.documentElement.classList.contains('sb-collapsed')));
    collapseBtn.addEventListener('click', toggleNav);
    shell.querySelector('.menu-toggle').addEventListener('click', toggleNav);
    shell.querySelector('.scrim').addEventListener('click', () => document.body.classList.remove('nav-open'));
    document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); toggleNav(); } });

    // floating labels for the icon-only rail (a CSS tooltip would be clipped by the scrolling nav)
    const tip = Util.h('<div class="sb-tip" role="tooltip"></div>'); document.body.appendChild(tip);
    shell.querySelectorAll('.nav-link, .sb-collapse').forEach((a) => {
      a.addEventListener('mouseenter', () => {
        if (!document.documentElement.classList.contains('sb-collapsed') || mobile()) return;
        const r = a.getBoundingClientRect();
        tip.textContent = a.dataset.label || a.getAttribute('aria-label');
        tip.style.top = `${r.top + r.height / 2}px`; tip.style.left = `${r.right + 10}px`; tip.classList.add('show');
      });
      a.addEventListener('mouseleave', () => tip.classList.remove('show'));
    });
    shell.querySelector('.sidebar-nav').addEventListener('scroll', () => tip.classList.remove('show'));

    // theme
    const themeMenu = UI.dropdown(shell.querySelector('.theme-btn'), '', { onOpen: (m) => paintThemes(m) });
    const paintThemes = (m) => (m.innerHTML = `<div class="menu-head"><strong>Theme</strong></div>${Theme.list.map((t) => `<button class="menu-item theme-opt" data-t="${t.id}" role="menuitemradio" aria-checked="${Theme.get() === t.id}"><span class="theme-dot td-${t.id}"></span><span style="flex:1"><strong style="display:block;font-weight:600">${esc(t.label)}</strong><small class="muted">${esc(t.hint)}</small></span>${Theme.get() === t.id ? icon('check') : ''}</button>`).join('')}`);
    themeMenu.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) Theme.set(b.dataset.t); });

    // notifications
    const bell = shell.querySelector('.bell');
    const notes = notifications();
    const notifMenu = UI.dropdown(bell, '', { onOpen: () => paintNotifs() });
    notifMenu.classList.add('notif-menu');
    function paintNotifs() {
      const read = readSet();
      const unread = notes.filter((n) => !read.has(n.id)).length;
      bell.querySelector('.pip') && bell.querySelector('.pip').remove();
      if (unread) bell.insertAdjacentHTML('beforeend', `<span class="pip">${unread > 9 ? '9+' : unread}</span>`);
      bell.setAttribute('aria-label', `Notifications${unread ? ` (${unread} unread)` : ''}`);
      notifMenu.innerHTML = `<div class="menu-head notif-head"><strong>Notifications</strong>${unread ? `<button class="btn btn-ghost btn-sm" data-readall>Mark all as read</button>` : '<span class="muted" style="font-size:12px">All read</span>'}</div>
        ${notes.length ? notes.map((n) => `<a class="notif ${read.has(n.id) ? 'read' : 'unread'}" href="${n.link}" data-id="${esc(n.id)}">
          <span class="notif-ic ${n.tone}">${UI.icon(n.icon)}</span><span class="notif-txt">${esc(n.text)}<small>${esc(n.sub)}</small></span>${UI.icon('chevronRight')}</a>`).join('')
          : `<div class="notif-empty">${UI.icon('checkCircle')}<strong>You're all caught up</strong><span>Nothing needs your attention right now.</span></div>`}`;
    }
    paintNotifs();
    notifMenu.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target.closest('[data-readall]')) { const r = readSet(); notes.forEach((n) => r.add(n.id)); saveRead(r); paintNotifs(); UI.toast('All notifications marked as read'); return; }
      const a = e.target.closest('.notif'); if (!a) return;
      const n = notes.find((x) => x.id === a.dataset.id);
      const r = readSet(); r.add(n.id); saveRead(r);
      try { sessionStorage.setItem('kf_notif_focus', JSON.stringify({ id: n.id, text: n.text })); } catch (err) { }
      notifMenu.classList.remove('open');
      // let the link navigate; show immediate feedback in case the page is the same one
      if (a.getAttribute('href').split('?')[0] === location.pathname.split('/').pop()) UI.toast('Opening…', 'info');
    });

    // user menu
    const menu = UI.dropdown(shell.querySelector('.user-btn'), `
      <div class="menu-head"><strong>${esc(user.name)}</strong><div class="muted" style="font-size:12px">${esc(user.email)}</div></div>
      <button class="menu-item" data-a="profile">${icon('user')}My profile</button>
      <button class="menu-item" data-a="password">${icon('key')}Change password</button>
      <a class="menu-item" href="${ROOT}?switch=1">${icon('users')}Switch demo user</a>
      <div class="menu-sep"></div>
      <button class="menu-item danger" data-a="logout">${icon('logout')}Sign out</button>`);
    menu.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'logout') { Store.log('Logout', 'auth', '—', 'Signed out'); Auth.logout(); location.href = ROOT; }
      if (a.dataset.a === 'profile') profile();
      if (a.dataset.a === 'password') changePassword();
    });

    // global search
    const gs = shell.querySelector('.topbar-search input');
    const results = Util.h('<div class="menu search-results"></div>'); gs.parentNode.appendChild(results);
    gs.addEventListener('input', Util.debounce(() => {
      const q = gs.value.trim().toLowerCase(); if (q.length < 2) { results.classList.remove('open'); return; }
      const hits = [];
      if (Auth.can('beneficiaries')) Auth.scoped('beneficiaries').filter((b) => b.name.toLowerCase().includes(q) || b.id.toLowerCase().includes(q)).slice(0, 5).forEach((b) => hits.push({ t: b.name, s: `Beneficiary · ${Store.locationName(b.location)}`, l: href('beneficiaries') + '?id=' + b.id }));
      if (Auth.can('schools')) Auth.scoped('schools').filter((s) => s.name.toLowerCase().includes(q)).slice(0, 4).forEach((s) => hits.push({ t: s.name, s: `${s.type} · ${s.block}`, l: href('schools') + '?id=' + s.id }));
      if (Auth.can('donors')) Store.all('donors').filter((d) => d.name.toLowerCase().includes(q)).slice(0, 3).forEach((d) => hits.push({ t: d.name, s: `Donor · ${d.type}`, l: href('donors') + '?id=' + d.id }));
      if (Auth.can('users')) Store.all('users').filter((u) => u.name.toLowerCase().includes(q)).slice(0, 3).forEach((u) => hits.push({ t: u.name, s: `User · ${u.email}`, l: href('users') + '?id=' + u.id }));
      results.innerHTML = hits.length ? hits.map((h) => `<a class="menu-item" href="${h.l}"><span><strong style="display:block;font-weight:600">${esc(h.t)}</strong><small class="muted">${esc(h.s)}</small></span></a>`).join('') : '<div class="muted" style="padding:10px">No matches</div>';
      results.classList.add('open');
    }, 150));
    gs.addEventListener('keydown', (e) => { if (e.key === 'Escape') { gs.value = ''; results.classList.remove('open'); } });

    // permission guard
    if (!Auth.can(moduleKey, 'view')) {
      const first = Auth.firstAllowedPage();
      content.innerHTML = `<div class="card denied">${icon('lock')}<h2>Access restricted</h2><p>Your role <strong>${esc(role ? role.name : '')}</strong> doesn't have permission to view <strong>${esc(LABELS[moduleKey] || moduleKey)}</strong>. Ask a Super Admin to update your role in Roles &amp; Permissions.</p>${first ? `<a class="btn btn-primary" href="${href(first)}">Go to ${esc(LABELS[first])}</a>` : ''}</div>`;
      return false;
    }
    document.title = `${title || LABELS[moduleKey]} · ${org.name} CRM`;
    notificationBanner(content);
    return true;
  }

  function profile() {
    const u = Auth.user(); const r = Auth.role();
    UI.drawer({
      title: u.name, subtitle: esc(u.designation || ''),
      body: `<div style="display:flex;align-items:center;gap:14px;margin-bottom:18px">${UI.avatar(u.name, 56)}<div><strong style="font-size:16px">${esc(u.name)}</strong><div class="muted">${esc(u.email)}</div></div></div>
        <dl class="dl"><dt>Role</dt><dd>${esc(r ? r.name : '')}</dd><dt>Program access</dt><dd>${u.programs && u.programs.length ? u.programs.map(UI.programChip).join(' ') : 'All programs'}</dd>
        <dt>Phone</dt><dd>${esc(u.phone || '—')}</dd><dt>Status</dt><dd>${UI.badge(u.status)}</dd><dt>Last login</dt><dd>${Util.dateTime(u.lastLogin)}</dd><dt>Member since</dt><dd>${Util.date(u.created)}</dd></dl>
        <div class="detail-section"><h3>What you can do</h3><div class="chips">${Object.entries(r.permissions).filter(([, p]) => p.view).map(([m, p]) => `<span class="chip">${esc(LABELS[m])}: ${['create', 'edit', 'delete', 'export'].filter((a) => p[a]).join(', ') || 'view only'}</span>`).join('')}</div></div>`,
      buttons: [{ label: 'Close' }],
    });
  }
  function changePassword() {
    const u = Auth.user();
    const f = UI.form([
      { key: 'current', label: 'Current password', type: 'password', required: true, span: 2 },
      { key: 'next', label: 'New password', type: 'password', required: true, span: 2, help: 'At least 8 characters with a number.', pattern: '^(?=.*\\d).{8,}$', patternMsg: 'Use at least 8 characters including a number.' },
      { key: 'confirm', label: 'Confirm new password', type: 'password', required: true, span: 2, validate: (v, all) => (v !== all.next ? 'Passwords do not match.' : '') },
    ]);
    UI.modal({ title: 'Change password', size: 'sm', body: f.el, buttons: [{ label: 'Cancel' }, { label: 'Update password', cls: 'btn-primary', onClick: (api) => {
      if (!f.validate()) return;
      if (f.values().current !== u.password) return f.setError('current', 'Current password is incorrect.');
      Store.update('users', u.id, { password: f.values().next }, 'Password changed'); api.close(); UI.toast('Password updated');
    } }] });
  }

  window.App = { init, NAV, LABELS, href };
})();
