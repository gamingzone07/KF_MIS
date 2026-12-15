/* Entry page — sign in, demo-account picker, theme switch. */
import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { db } from '@/store/db';
import { auth, signInBlock, useAuth } from '@/store/auth';
import { THEMES, theme, useTheme } from '@/store/theme';
import { moneyShort, num } from '@/lib/util';
import { href } from '@/config/nav';
import { Icon, Logo } from '@/components/ui/Icon';
import { Avatar } from '@/components/ui/display';
import { Modal } from '@/components/ui/Modal';
import { openDialog } from '@/components/ui/dialogs';
import { toast } from '@/components/ui/toast';
import type { User } from '@/types/models';
import './login.css';

export function LoginPage() {
  useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const currentTheme = useTheme();
  const next = params.get('next');
  const switching = !!params.get('switch');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { document.title = 'Sign in · Karunodaya CRM'; }, []);
  useEffect(() => { if (switching) auth.logout(); }, [switching]);

  const target = () => {
    const allowed = next && auth.can(next, 'view') ? next : auth.firstAllowedPage();
    return allowed ? href(allowed) : null;
  };

  // already signed in → straight in (unless switching user)
  if (auth.user() && !switching) {
    const t = target();
    if (t) return <Navigate to={t} replace />;
  }

  const submit = (em: string, pw: string) => {
    setError('');
    if (!em || !pw) return setError('Enter your email and password.');
    const res = auth.login(em, pw, remember);
    if (!res.ok) return setError(res.error);
    const t = target();
    if (!t) { auth.logout(); return setError('Your role has no modules assigned yet. Contact an administrator.'); }
    navigate(t);
  };
  const onSubmit = (e: FormEvent) => { e.preventDefault(); submit(email, password); };

  const pickAccount = () => openDialog((close) => (
    <AccountPicker onClose={close} onPick={(u) => { setEmail(u.email); setPassword(u.password); close(); submit(u.email, u.password); }} />
  ));

  const d = db.data;
  const active = d.beneficiaries.filter((b) => ['Enrolled', 'Re-enrolled'].includes(b.status)).length;
  const stats: [string | number, string][] = [
    [num(active), 'Active beneficiaries'], [d.schools.length, 'Schools & centres'],
    [d.programs.length, 'Programs'], [moneyShort(d.grants.filter((g) => g.status === 'Active').reduce((a, g) => a + g.amount, 0)), 'Active grants'],
  ];

  return (
    <div className="login-page">
      <div className="login-wrap">
        <section className="login-hero">
          <div className="hero-kite" aria-hidden="true"><Logo /></div>
          <div className="hero-top">
            <div className="brand-mark hero-mark"><Logo /></div>
            <div><strong>Karunodaya Foundation</strong><span>NGO CRM · Management Information System</span></div>
          </div>
          <div className="hero-copy">
            <p className="hero-tag">Quality education · Adolescent empowerment</p>
            <h1>One place for every program, beneficiary, school and donor.</h1>
            <p>Field teams log activities and reflections, managers track progress on live dashboards, and finance manages grants — each seeing only what their role allows.</p>
          </div>
          <div className="hero-stats">{stats.map(([v, l]) => <div className="hero-stat" key={l}><b>{v}</b><span>{l}</span></div>)}</div>
          <div className="hero-programs">{d.programs.map((p) => <span key={p.id}>{p.full}</span>)}</div>
        </section>

        <section className="login-panel">
          <div className="login-card">
            <h2>Sign in</h2>
            <p className="secondary">Use your organisation email and password.</p>
            <p className="mock-note">This is a mockup. <strong>Adolescent Girls Program (AGP)</strong> centres and girls’ records are real program data; everything else is <strong>temporary sample data</strong>.</p>
            <form className="login-form" noValidate onSubmit={onSubmit}>
              <div className="field">
                <label htmlFor="email">Email</label>
                <input className="input" id="email" type="email" autoComplete="username" placeholder="name@karunodaya.in" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="password">Password</label>
                <input className="input" id="password" type="password" autoComplete="current-password" placeholder="••••••••" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div className="login-row">
                <label className="check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in</label>
                <a href="#" onClick={(e) => { e.preventDefault(); toast('A reset link would be emailed to the address above (mockup).', 'info'); }}>Forgot password?</a>
              </div>
              <div className={`login-error ${error ? 'show' : ''}`} role="alert">{error}</div>
              <button className="btn btn-primary login-btn" type="submit">Sign in</button>
            </form>

            <div className="login-or"><span>or</span></div>
            <button className="btn choose-btn" type="button" onClick={pickAccount}><Icon name="users" />Choose a demo account</button>
            <p className="choose-hint muted">Try the CRM as an admin, manager, finance lead or field facilitator — each sees only what their role allows.</p>

            <div className="login-foot">
              <span className="muted theme-label">Theme</span>
              <div className="seg" role="radiogroup" aria-label="Theme">
                {THEMES.map((t) => (
                  <button key={t.id} type="button" role="radio" aria-checked={currentTheme === t.id} className={currentTheme === t.id ? 'active' : ''} onClick={() => theme.set(t.id)}>{t.label}</button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function AccountPicker({ onClose, onPick }: { onClose: () => void; onPick: (u: User) => void }) {
  const d = db.data;
  const [q, setQ] = useState('');
  const [chosen, setChosen] = useState<User | null>(null);
  const roleOf = (u: User) => d.roles.find((r) => r.id === u.role)?.name || u.role;
  const scopeOf = (u: User) => (u.programs?.length ? u.programs.map((id) => d.programs.find((p) => p.id === id)?.name || id).join(', ') : 'All programs');
  const query = q.trim().toLowerCase();

  return (
    <Modal
      title="Choose a demo account" subtitle="Pick who you want to sign in as, then click Sign in." onClose={onClose}
      buttons={[
        { label: 'Cancel' },
        { label: chosen ? `Sign in as ${chosen.name.split(' ')[0]}` : 'Sign in', cls: 'btn-primary', icon: 'check', disabled: !chosen, onClick: () => chosen && onPick(chosen) },
      ]}
    >
      <div className="acct-picker">
        <div className="acct-search"><Icon name="search" /><input className="input" type="search" placeholder="Search by name, role or program…" aria-label="Search accounts" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="acct-list" role="radiogroup" aria-label="Demo accounts">
          {d.users.map((u) => {
            const block = signInBlock(u);
            const off = !!block;
            const hay = `${u.name} ${u.email} ${roleOf(u)} ${scopeOf(u)}`.toLowerCase();
            return (
              <label key={u.id} className={`acct ${off ? 'off' : ''} ${chosen?.id === u.id ? 'on' : ''} ${query && !hay.includes(query) ? 'hidden' : ''}`}
                onDoubleClick={() => { if (!off) onPick(u); }}>
                <input type="radio" name="acct" value={u.id} disabled={off} checked={chosen?.id === u.id} onChange={() => setChosen(u)} />
                <Avatar name={u.name} />
                <span className="acct-main"><strong>{u.name}</strong><small>{u.email}</small></span>
                <span className="acct-meta">
                  <span className={`badge ${off ? 'plain' : 'brand'}`}>{roleOf(u)}</span>
                  <small>{u.status !== 'Active' ? 'Inactive — cannot sign in' : off ? 'Program not active — cannot sign in' : scopeOf(u)}</small>
                </span>
              </label>
            );
          })}
        </div>
        <p className="muted acct-note">All demo accounts use the password <code>demo123</code>.</p>
      </div>
    </Modal>
  );
}
