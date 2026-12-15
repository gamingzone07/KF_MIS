/* Entry page — sign in, demo-account picker, theme switch */
(function () {
  const { esc } = Util;
  const next = Util.qs('next');
  const target = () => {
    const allowed = next && Auth.can(next, 'view') ? next : Auth.firstAllowedPage();
    return allowed ? `modules/${allowed}/${allowed}.html` : null;
  };

  // Already signed in? go straight in (unless switching user)
  if (Auth.user() && !Util.qs('switch')) { const t = target(); if (t) { location.replace(t); return; } }
  if (Util.qs('switch')) Auth.logout();

  // hero numbers
  const d = Store.data;
  const active = d.beneficiaries.filter((b) => ['Enrolled', 'Re-enrolled'].includes(b.status)).length;
  document.getElementById('hero-stats').innerHTML = [
    [Util.num(active), 'Active beneficiaries'], [d.schools.length, 'Schools & centres'],
    [d.programs.length, 'Programs'], [Util.moneyShort(d.grants.filter((g) => g.status === 'Active').reduce((a, g) => a + g.amount, 0)), 'Active grants'],
  ].map(([v, l]) => `<div class="hero-stat"><b>${v}</b><span>${l}</span></div>`).join('');
  document.getElementById('hero-programs').innerHTML = d.programs.map((p) => `<span>${esc(p.full)}</span>`).join('');

  // form
  const emailEl = document.getElementById('email'), pwEl = document.getElementById('password');
  const err = document.getElementById('login-error');
  function submit() {
    err.classList.remove('show');
    const email = emailEl.value, pw = pwEl.value;
    if (!email || !pw) { err.textContent = 'Enter your email and password.'; err.classList.add('show'); return false; }
    const res = Auth.login(email, pw, document.getElementById('remember').checked);
    if (!res.ok) { err.textContent = res.error; err.classList.add('show'); return false; }
    const t = target();
    if (!t) { err.textContent = 'Your role has no modules assigned yet. Contact an administrator.'; err.classList.add('show'); Auth.logout(); return false; }
    location.href = t;
    return true;
  }
  document.getElementById('login-form').addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  document.getElementById('forgot').addEventListener('click', (e) => { e.preventDefault(); UI.toast('A reset link would be emailed to the address above (mockup).', 'info'); });

  // demo-account picker: choose an account in a pop-up, then sign in
  document.getElementById('choose-account').addEventListener('click', () => {
    let chosen = null;
    const roleOf = (u) => (d.roles.find((r) => r.id === u.role) || {}).name || u.role;
    const scopeOf = (u) => (u.programs && u.programs.length ? u.programs.map((id) => (d.programs.find((p) => p.id === id) || {}).name || id).join(', ') : 'All programs');
    const body = Util.h(`<div class="acct-picker">
      <div class="acct-search"><svg class="icon" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input class="input" type="search" placeholder="Search by name, role or program…" aria-label="Search accounts"></div>
      <div class="acct-list" role="radiogroup" aria-label="Demo accounts">${d.users.map((u) => {
        const off = u.status !== 'Active';
        return `<label class="acct ${off ? 'off' : ''}" data-id="${u.id}" data-q="${esc(`${u.name} ${u.email} ${roleOf(u)} ${scopeOf(u)}`.toLowerCase())}">
          <input type="radio" name="acct" value="${u.id}" ${off ? 'disabled' : ''}>
          ${UI.avatar(u.name)}
          <span class="acct-main"><strong>${esc(u.name)}</strong><small>${esc(u.email)}</small></span>
          <span class="acct-meta"><span class="badge ${off ? 'plain' : 'brand'}">${esc(roleOf(u))}</span><small>${off ? 'Inactive — cannot sign in' : esc(scopeOf(u))}</small></span>
        </label>`;
      }).join('')}</div>
      <p class="muted acct-note">All demo accounts use the password <code>demo123</code>.</p></div>`);
    const m = UI.modal({
      title: 'Choose a demo account', subtitle: 'Pick who you want to sign in as, then click Sign in.', body,
      buttons: [{ label: 'Cancel' }, { label: 'Sign in', cls: 'btn-primary', icon: 'check', onClick: (api) => go(api) }],
    });
    const signBtn = m.el.querySelector('.modal-foot .btn-primary');
    signBtn.disabled = true;
    const go = (api) => {
      if (!chosen) return;
      emailEl.value = chosen.email; pwEl.value = chosen.password;
      api.close();
      submit();
    };
    body.querySelector('.acct-list').addEventListener('change', (e) => {
      chosen = d.users.find((u) => u.id === e.target.value);
      body.querySelectorAll('.acct').forEach((a) => a.classList.toggle('on', a.dataset.id === chosen.id));
      signBtn.disabled = false;
      signBtn.lastChild.textContent = `Sign in as ${chosen.name.split(' ')[0]}`;
    });
    body.querySelector('.acct-list').addEventListener('dblclick', (e) => { const a = e.target.closest('.acct:not(.off)'); if (a) { a.querySelector('input').checked = true; a.querySelector('input').dispatchEvent(new Event('change', { bubbles: true })); go(m); } });
    body.querySelector('.acct-search input').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      body.querySelectorAll('.acct').forEach((a) => a.classList.toggle('hidden', !!q && !a.dataset.q.includes(q)));
    });
    body.querySelector('.acct-search input').focus();
  });

  // brand + theme switch
  document.getElementById('hero-logo').innerHTML = UI.logo();
  document.getElementById('hero-kite').innerHTML = UI.logo();
  const seg = document.getElementById('theme-seg');
  const paintSeg = () => (seg.innerHTML = Theme.list.map((t) => `<button type="button" role="radio" aria-checked="${Theme.get() === t.id}" class="${Theme.get() === t.id ? 'active' : ''}" data-t="${t.id}">${esc(t.label)}</button>`).join(''));
  paintSeg(); seg.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { Theme.set(b.dataset.t); paintSeg(); } });
})();
