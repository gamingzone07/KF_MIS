/* Settings module */
(function () {
  if (!App.init('settings')) return;
  const { esc, icon } = { esc: Util.esc, icon: UI.icon };
  const canEdit = Auth.can('settings', 'edit');

  /* ---------- tabs ---------- */
  function showTab(t) {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
    document.querySelectorAll('[data-panel]').forEach((p) => p.classList.toggle('hidden', p.dataset.panel !== t));
  }
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  /* ---------- organisation ---------- */
  function renderOrg() {
    const el = document.getElementById('org');
    const f = UI.form([
      { type: 'section', label: 'Identity' },
      { key: 'name', label: 'Organisation name', required: true, disabled: !canEdit },
      { key: 'short', label: 'Short name / initials', required: true, maxlength: 4, disabled: !canEdit, help: 'Shown in the logo mark.' },
      { key: 'tagline', label: 'Focus area / tagline', span: 2, disabled: !canEdit },
      { type: 'section', label: 'Registration & compliance' },
      { key: 'regNo', label: 'Registration no.', disabled: !canEdit },
      { key: 'pan', label: 'PAN', pattern: '^[A-Z]{5}[0-9]{4}[A-Z]$', patternMsg: 'Format: AAAAA9999A', disabled: !canEdit },
      { key: 'reg12A', label: '12A registered', type: 'radio', options: ['Yes', 'No', 'Applied'], disabled: !canEdit },
      { key: 'reg80G', label: '80G registered', type: 'radio', options: ['Yes', 'No', 'Applied'], disabled: !canEdit },
      { key: 'fcra', label: 'FCRA', type: 'radio', options: ['Yes', 'No', 'Applied'], disabled: !canEdit },
      { key: 'fyStart', label: 'Financial year starts', type: 'select', options: Util.MONTHS_FULL, disabled: !canEdit },
      { type: 'section', label: 'Contact' },
      { key: 'address', label: 'Address', span: 2, disabled: !canEdit },
      { key: 'email', label: 'Email', type: 'email', disabled: !canEdit },
      { key: 'phone', label: 'Phone', disabled: !canEdit },
      { key: 'website', label: 'Website', span: 2, disabled: !canEdit },
    ], { ...Store.data.org });
    el.innerHTML = '<div class="card-body"></div>';
    el.firstChild.appendChild(f.el);
    if (canEdit) {
      const foot = Util.h(`<div class="settings-foot"><button class="btn" data-a="reset">Reset</button><button class="btn btn-primary" data-a="save">${icon('save')}Save organisation profile</button></div>`);
      el.appendChild(foot);
      foot.querySelector('[data-a=reset]').addEventListener('click', renderOrg);
      foot.querySelector('[data-a=save]').addEventListener('click', () => {
        if (!f.validate()) return;
        Object.assign(Store.data.org, f.values()); Store.save(); Store.log('Updated', 'settings', '—', 'Organisation profile');
        UI.toast('Organisation profile saved'); setTimeout(() => location.reload(), 700);
      });
    }
  }

  /* ---------- master lists ---------- */
  const MASTER_LABELS = {
    blocks: ['Blocks', 'Used for schools & centres'], agendas: ['Session agendas', 'Session Reflections → Agenda'], activityTypes: ['Activity types', 'Session Reflections → Activity conducted'],
    grades: ['Grades / classes', 'Beneficiaries → Grade'], conditions: ['Facility condition scale', 'Reflections → Condition (ordered)'], communities: ['Communities', 'Beneficiaries → Community'], donorTypes: ['Donor types', 'Donors → Type'],
  };
  function renderMasters() {
    const el = document.getElementById('masters');
    const m = Store.data.masters;
    el.innerHTML = `${canEdit ? '' : `<div class="card" style="padding:12px 16px;margin-bottom:14px;color:var(--ink-2)">${icon('lock')} You can view master lists but not change them.</div>`}<div class="master-grid">${Object.entries(MASTER_LABELS).map(([k, [label, used]]) => `
      <div class="card master-card" data-k="${k}"><div class="card-head"><div><h2>${esc(label)}</h2><div class="sub">${esc(used)} · ${m[k].length} values</div></div></div>
      <div class="card-body"><div class="master-items">${m[k].map((v, i) => `<span class="chip">${esc(v)}${canEdit ? `<button data-rm="${i}" aria-label="Remove ${esc(v)}">${icon('x')}</button>` : ''}</span>`).join('')}</div>
      ${canEdit ? `<form class="master-add"><input class="input" placeholder="Add value…" aria-label="New ${esc(label)} value"><button class="btn btn-sm" type="submit">${icon('plus')}Add</button></form>` : ''}</div></div>`).join('')}</div>`;
  }
  document.getElementById('masters').addEventListener('submit', (e) => {
    e.preventDefault();
    const card = e.target.closest('[data-k]'); const k = card.dataset.k; const inp = card.querySelector('input'); const v = inp.value.trim();
    if (!v) return;
    if (Store.data.masters[k].some((x) => x.toLowerCase() === v.toLowerCase())) return UI.toast('That value already exists.', 'error');
    Store.data.masters[k].push(v); Store.save(); Store.log('Updated', 'settings', '—', `${MASTER_LABELS[k][0]}: added "${v}"`);
    renderMasters(); document.querySelector(`[data-k="${k}"] input`).focus();
  });
  document.getElementById('masters').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-rm]'); if (!b) return;
    const k = b.closest('[data-k]').dataset.k; const v = Store.data.masters[k][+b.dataset.rm];
    if (!(await UI.confirm({ title: 'Remove value?', message: `“${esc(v)}” will no longer be offered in ${esc(MASTER_LABELS[k][1])}. Existing records keep their value.`, confirmLabel: 'Remove' }))) return;
    Store.data.masters[k].splice(+b.dataset.rm, 1); Store.save(); Store.log('Updated', 'settings', '—', `${MASTER_LABELS[k][0]}: removed "${v}"`); renderMasters();
  });

  /* ---------- preferences (per browser) ---------- */
  function renderPrefs() {
    const el = document.getElementById('prefs');
    el.innerHTML = `<div class="card-body">
      <div class="pref-row" style="align-items:flex-start"><div><strong>Theme</strong><p>Pick how the CRM looks in this browser.</p></div>
        <div class="theme-cards" role="radiogroup" aria-label="Theme">${Theme.list.map((t) => `<button class="theme-card ${Theme.get() === t.id ? 'on' : ''}" data-theme-pick="${t.id}" role="radio" aria-checked="${Theme.get() === t.id}"><span class="swatch sw-${t.id}"><i></i><i></i><i></i></span><strong>${esc(t.label)}</strong><small>${esc(t.hint)}</small></button>`).join('')}</div></div>
      <div class="pref-row"><div><strong>Language</strong><p>Interface language (Hindi coming soon).</p></div><select class="select" disabled><option>English</option><option>हिन्दी</option></select></div>
      <div class="pref-row"><div><strong>Email notifications</strong><p>Daily digest of entries awaiting your verification.</p></div><label class="check"><span class="switch"><input type="checkbox" checked><span></span></span></label></div>
      <div class="pref-row"><div><strong>Donor report reminders</strong><p>Remind 14 days before a grant report is due.</p></div><label class="check"><span class="switch"><input type="checkbox" checked><span></span></span></label></div>
    </div>`;
    el.querySelectorAll('[data-theme-pick]').forEach((b) => b.addEventListener('click', () => { Theme.set(b.dataset.themePick); renderPrefs(); UI.toast(`${Theme.list.find((x) => x.id === b.dataset.themePick).label} theme applied`); }));
    el.querySelectorAll('.switch input').forEach((s) => s.addEventListener('change', () => UI.toast('Preference saved')));
  }

  /* ---------- data & backup ---------- */
  function renderData() {
    const el = document.getElementById('data');
    const d = Store.data;
    const counts = [['Programs', d.programs], ['Schools & centres', d.schools], ['Beneficiaries', d.beneficiaries], ['Field activities', d.activities], ['Session reflections', d.reflections], ['Donors', d.donors], ['Grants', d.grants], ['Users', d.users], ['Roles', d.roles], ['Audit events', d.audit]];
    let size = 0; try { size = (localStorage.getItem('kf_crm_db_v5') || '').length; } catch (e) { }
    el.innerHTML = `<div class="data-grid">
      <div class="card data-card"><span class="icon-lg">${icon('download')}</span><h2>Download backup</h2><p>Full JSON snapshot of every record, user and role. Keep it somewhere safe.</p><button class="btn" data-a="backup">${icon('download')}Download .json</button></div>
      <div class="card data-card"><span class="icon-lg">${icon('excel')}</span><h2>Export all to Excel</h2><p>One workbook with a sheet per register — handy for Looker Studio or donor audits.</p><button class="btn" data-a="xlsx">${icon('excel')}Export workbook</button></div>
      ${canEdit ? `<div class="card data-card"><span class="icon-lg">${icon('upload')}</span><h2>Restore backup</h2><p>Replace all data with a previously downloaded JSON backup.</p><label class="btn">${icon('upload')}Choose file<input type="file" accept=".json" class="sr-only" data-a="restore"></label></div>
      <div class="card data-card danger"><span class="icon-lg">${icon('refresh')}</span><h2>Reset demo data</h2><p>Discard every change made in this browser and reload the original demo dataset.</p><button class="btn btn-danger" data-a="reset">Reset data</button></div>` : ''}
    </div>
    <div class="card" style="margin-top:16px;max-width:560px"><div class="card-head"><div><h2>Storage</h2><div class="sub">Mockup stores data in this browser (localStorage) · ${(size / 1024).toFixed(0)} KB used</div></div></div>
      <div class="card-body"><table class="table compact storage-table"><tbody>${counts.map(([l, a]) => `<tr><td>${l}</td><td>${Util.num(a.length)}</td></tr>`).join('')}</tbody></table></div></div>`;
  }
  document.getElementById('data').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    if (b.dataset.a === 'backup') { Export.download(new Blob([JSON.stringify(Store.data, null, 2)], { type: 'application/json' }), `karunodaya_crm_backup_${Util.today()}.json`); Store.log('Exported', 'settings', '—', 'Full JSON backup'); UI.toast('Backup downloaded'); }
    if (b.dataset.a === 'xlsx') {
      const d = Store.data; const auto = (rows) => { const keys = Util.uniq(rows.flatMap((r) => Object.keys(r))).filter((k) => !['password', 'permissions', 'values', 'indicators'].includes(k)); return keys.map((k) => ({ label: k, value: (r) => (Array.isArray(r[k]) ? r[k].join(', ') : r[k]) })); };
      Export.excel('Karunodaya CRM full export', ['programs', 'schools', 'beneficiaries', 'activities', 'reflections', 'donors', 'grants', 'users', 'audit'].map((k) => ({ name: k, columns: auto(d[k]), rows: d[k] })));
      Store.log('Exported', 'settings', '—', 'Full Excel workbook');
    }
    if (b.dataset.a === 'reset' && (await UI.confirm({ title: 'Reset all data?', message: 'Every change made in this browser — records, users, roles and settings — will be replaced with the original demo data.', confirmLabel: 'Reset data' }))) { Store.reset(); UI.toast('Demo data restored'); setTimeout(() => location.reload(), 600); }
  });
  document.getElementById('data').addEventListener('change', async (e) => {
    if (e.target.dataset.a !== 'restore' || !e.target.files[0]) return;
    try {
      const obj = JSON.parse(await e.target.files[0].text());
      if (!obj.programs || !obj.users || !obj.roles) throw new Error('Not a Karunodaya CRM backup');
      if (!(await UI.confirm({ title: 'Restore this backup?', message: `${obj.beneficiaries?.length || 0} beneficiaries, ${obj.users.length} users. Current data will be replaced.`, confirmLabel: 'Restore' }))) return;
      Store.data = obj; Store.save(); Store.log('Imported', 'settings', '—', 'Restored JSON backup'); UI.toast('Backup restored'); setTimeout(() => location.reload(), 600);
    } catch (err) { UI.toast('Could not restore: ' + err.message, 'error'); }
  });

  renderOrg(); renderMasters(); renderPrefs(); renderData();
  if (Util.qs('tab')) showTab(Util.qs('tab'));
})();
