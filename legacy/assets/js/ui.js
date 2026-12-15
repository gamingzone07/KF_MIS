/* ==========================================================================
   UI kit — icons, toast, modal, confirm, drawer, dropdown, form builder,
   DataTable and a generic CRUD page controller used by most modules.
   ========================================================================== */
(function () {
  const { esc } = Util;

  /* ---------------- Icons ---------------- */
  const P = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    programs: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    beneficiaries: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    schools: '<path d="M3 21h18"/><path d="M5 21V8l7-5 7 5v13"/><path d="M9 21v-6h6v6"/><path d="M10 10h4"/>',
    activities: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    reflections: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8"/><path d="M8 13h5"/>',
    donors: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    reports: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 18v-2"/><path d="M12 18v-5"/><path d="M16 18v-3"/>',
    roles: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    audit: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    settings: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    excel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
    pdf: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    panelClose: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/>',
    panelOpen: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/>',
    palette: '<circle cx="13.5" cy="6.5" r="1.2"/><circle cx="17.5" cy="10.5" r="1.2"/><circle cx="8.5" cy="7.5" r="1.2"/><circle cx="6.5" cy="12.5" r="1.2"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 9.8C22 5.5 17.5 2 12 2z"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 14 0v1"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    rupee: '<path d="M6 3h12"/><path d="M6 8h12"/><path d="m6 13 8.5 8"/><path d="M6 13h3"/><path d="M9 13c6.667 0 6.667-10 0-10"/>',
    trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54z"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
    chart: '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-9"/>',
    table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
    expand: '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  };
  const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || P.info}</svg>`;
  // Kite mark — echoes the kite in the karunodaya.in logo; colours come from the active theme
  const logo = () => `<svg class="logo-kite" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M17 2.5 27.5 11 19 21.5 8.5 13z" fill="var(--logo-a)"/>
    <path d="M17 2.5 19 21.5M8.5 13 27.5 11" stroke="var(--logo-line)" stroke-width="1.3" fill="none"/>
    <path d="M19 21.5c-3 2.2-.6 4.2-3.4 6.2-1.6 1.1-3.3 1-4.6.3" stroke="var(--logo-b)" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="m13.6 25.6 1.8 1.2-.3-2.1zM10 28.2l2 .5-.9-1.9z" fill="var(--logo-b)"/></svg>`;

  /* ---------------- Toast ---------------- */
  function toast(msg, type = 'success') {
    let box = document.querySelector('.toasts');
    if (!box) { box = Util.h('<div class="toasts" role="status" aria-live="polite"></div>'); document.body.appendChild(box); }
    const t = Util.h(`<div class="toast ${type}">${icon(type === 'error' ? 'alert' : type === 'info' ? 'info' : 'checkCircle')}<span>${esc(msg)}</span></div>`);
    box.appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .25s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 260); }, 3200);
  }

  /* ---------------- Modal ---------------- */
  function modal({ title, subtitle = '', body = '', size = '', buttons = [], drawer = false, onClose } = {}) {
    const ov = Util.h(`<div class="overlay ${drawer ? 'drawer-overlay' : ''}">
      <div class="${drawer ? 'drawer' : 'modal ' + size}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="modal-head"><div><h2>${esc(title)}</h2>${subtitle ? `<div class="sub">${subtitle}</div>` : ''}</div>
          <button class="btn btn-ghost btn-icon btn-sm" data-close aria-label="Close">${icon('x')}</button></div>
        <div class="modal-body"></div>
        ${buttons.length ? '<div class="modal-foot"></div>' : ''}
      </div></div>`);
    const bodyEl = ov.querySelector('.modal-body');
    if (typeof body === 'string') bodyEl.innerHTML = body; else if (body) bodyEl.appendChild(body);
    const foot = ov.querySelector('.modal-foot');
    const api = {
      el: ov, body: bodyEl,
      close() { ov.remove(); document.removeEventListener('keydown', onKey); onClose && onClose(); },
    };
    buttons.forEach((b) => {
      const btn = Util.h(`<button class="btn ${b.cls || ''} ${b.left ? 'left' : ''}">${b.icon ? icon(b.icon) : ''}${esc(b.label)}</button>`);
      btn.addEventListener('click', () => (b.onClick ? b.onClick(api, btn) : api.close()));
      foot.appendChild(btn);
    });
    function onKey(e) { if (e.key === 'Escape') api.close(); }
    document.addEventListener('keydown', onKey);
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) api.close(); });
    ov.querySelector('[data-close]').addEventListener('click', () => api.close());
    document.body.appendChild(ov);
    setTimeout(() => { const f = ov.querySelector('.modal-body input:not([type=hidden]):not([disabled]), .modal-body select, .modal-body textarea'); f && f.focus(); }, 30);
    return api;
  }
  function drawer(opts) { return modal({ ...opts, drawer: true }); }

  function confirm({ title = 'Are you sure?', message = '', confirmLabel = 'Delete', danger = true } = {}) {
    return new Promise((resolve) => {
      let done = false;
      const m = modal({
        title, size: 'sm',
        body: `<div class="confirm-icon" style="${danger ? '' : 'background:var(--info-soft);color:var(--info)'}">${icon(danger ? 'alert' : 'info')}</div><p class="secondary">${message}</p>`,
        buttons: [
          { label: 'Cancel', onClick: (api) => { done = true; api.close(); resolve(false); } },
          { label: confirmLabel, cls: danger ? 'btn-danger' : 'btn-primary', onClick: (api) => { done = true; api.close(); resolve(true); } },
        ],
        onClose: () => { if (!done) resolve(false); },
      });
      return m;
    });
  }

  /* ---------------- Dropdown ---------------- */
  function dropdown(trigger, menuHtml, { onOpen } = {}) {
    const wrap = document.createElement('div'); wrap.className = 'dropdown';
    trigger.parentNode.insertBefore(wrap, trigger); wrap.appendChild(trigger);
    const menu = Util.h(`<div class="menu" role="menu">${menuHtml}</div>`); wrap.appendChild(menu);
    trigger.addEventListener('click', (e) => { e.stopPropagation(); document.querySelectorAll('.menu.open').forEach((m) => m !== menu && m.classList.remove('open')); menu.classList.toggle('open'); if (menu.classList.contains('open') && onOpen) onOpen(menu); });
    menu.addEventListener('click', (e) => { if (e.target.closest('.menu-item')) menu.classList.remove('open'); });
    return menu;
  }
  document.addEventListener('click', () => document.querySelectorAll('.menu.open').forEach((m) => m.classList.remove('open')));

  /* ---------------- Form builder ---------------- */
  const optList = (opts, values) => (typeof opts === 'function' ? opts(values) : opts || []).map((o) => (typeof o === 'object' ? o : { value: o, label: o }));

  function form(fieldsDef, initial = {}, { onChange } = {}) {
    const values = { ...initial };
    const el = document.createElement('form'); el.className = 'form-grid'; el.noValidate = true;
    el.addEventListener('submit', (e) => e.preventDefault());
    const getFields = () => (typeof fieldsDef === 'function' ? fieldsDef(values) : fieldsDef);

    function render() {
      el.innerHTML = '';
      getFields().forEach((f) => {
        if (f.type === 'section') { el.appendChild(Util.h(`<div class="form-section">${esc(f.label)}</div>`)); return; }
        if (f.type === 'hidden') return;
        const id = 'f_' + f.key;
        const v = values[f.key] ?? '';
        const req = f.required ? '<span class="req">*</span>' : '';
        let input = '';
        const common = `id="${id}" name="${f.key}" ${f.disabled ? 'disabled' : ''} ${f.required ? 'required' : ''}`;
        switch (f.type) {
          case 'select':
            input = `<select class="select" ${common}><option value="">${esc(f.placeholder || 'Select…')}</option>${optList(f.options, values).map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`; break;
          case 'textarea':
            input = `<textarea class="textarea" ${common} rows="${f.rows || 3}" placeholder="${esc(f.placeholder || '')}">${esc(v)}</textarea>`; break;
          case 'radio':
            input = `<div class="radio-row">${optList(f.options, values).map((o) => `<label class="check"><input type="radio" name="${f.key}" value="${esc(o.value)}" ${String(o.value) === String(v) ? 'checked' : ''}> ${esc(o.label)}</label>`).join('')}</div>`; break;
          case 'checkboxes': {
            const arr = Array.isArray(v) ? v : [];
            input = `<div class="check-grid">${optList(f.options, values).map((o) => `<label class="check"><input type="checkbox" name="${f.key}" value="${esc(o.value)}" ${arr.includes(o.value) ? 'checked' : ''}> ${esc(o.label)}</label>`).join('')}</div>`; break;
          }
          case 'switch':
            input = `<label class="check"><span class="switch"><input type="checkbox" ${common} ${v ? 'checked' : ''}><span></span></span> ${esc(f.switchLabel || '')}</label>`; break;
          default:
            input = `<input class="input" type="${f.type || 'text'}" ${common} value="${esc(v)}" placeholder="${esc(f.placeholder || '')}" ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.max !== undefined ? `max="${f.max}"` : ''} ${f.step ? `step="${f.step}"` : ''} ${f.maxlength ? `maxlength="${f.maxlength}"` : ''} autocomplete="off">`;
        }
        const wrap = Util.h(`<div class="field ${f.span === 2 ? 'span-2' : ''}" data-key="${f.key}">
          <label for="${id}">${esc(f.label)}${req}</label>${input}
          ${f.help ? `<div class="field-help">${esc(f.help)}</div>` : ''}<div class="field-error"></div></div>`);
        el.appendChild(wrap);
      });
    }

    function readField(name) {
      const f = getFields().find((x) => x.key === name); if (!f) return;
      if (f.type === 'checkboxes') values[name] = [...el.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);
      else if (f.type === 'radio') { const c = el.querySelector(`input[name="${name}"]:checked`); values[name] = c ? c.value : ''; }
      else if (f.type === 'switch') values[name] = el.querySelector(`[name="${name}"]`).checked;
      else if (f.type === 'number') { const raw = el.querySelector(`[name="${name}"]`).value; values[name] = raw === '' ? '' : Number(raw); }
      else values[name] = el.querySelector(`[name="${name}"]`).value;
      return f;
    }
    function handle(e) {
      const name = e.target.name; if (!name) return;
      const f = readField(name);
      const w = el.querySelector(`.field[data-key="${name}"]`); w && w.classList.remove('invalid');
      if (f && f.rerender && e.type === 'change') { (f.onChange || (() => { }))(values); render(); }
      onChange && onChange(values, name);
    }
    el.addEventListener('input', handle); el.addEventListener('change', handle);
    render();

    function validate() {
      let ok = true; let first = null;
      getFields().forEach((f) => {
        if (!f.key || f.type === 'section' || f.type === 'hidden') return;
        const v = values[f.key];
        let err = '';
        const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
        if (f.required && empty) err = `${f.label} is required.`;
        else if (!empty && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) err = 'Enter a valid email address.';
        else if (!empty && f.pattern && !new RegExp(f.pattern).test(v)) err = f.patternMsg || 'Invalid format.';
        else if (!empty && f.type === 'number' && f.min !== undefined && v < f.min) err = `Must be at least ${f.min}.`;
        else if (!empty && f.type === 'number' && f.max !== undefined && v > f.max) err = `Must be at most ${f.max}.`;
        else if (f.validate) err = f.validate(v, values) || '';
        const w = el.querySelector(`.field[data-key="${f.key}"]`);
        if (w) { w.classList.toggle('invalid', !!err); w.querySelector('.field-error').textContent = err; }
        if (err) { ok = false; first = first || w; }
      });
      if (first) { const i = first.querySelector('input,select,textarea'); i && i.focus(); }
      return ok;
    }
    function setError(key, msg) { const w = el.querySelector(`.field[data-key="${key}"]`); if (w) { w.classList.add('invalid'); w.querySelector('.field-error').textContent = msg; } }
    return { el, values: () => values, validate, setError, render };
  }


  /* ---------------- Date range picker ----------------
     dateRange(mount, { value:{preset}, label, onChange(sel), align }) -> { get(), set(sel, fire), range() } */
  function dateRange(mount, { value = { preset: 'all' }, label = 'Date', onChange, align = 'left' } = {}) {
    let sel = { ...value };
    const wrap = Util.h(`<div class="dr"><button type="button" class="btn dr-btn" aria-haspopup="dialog" aria-expanded="false">${icon('calendar')}<span class="dr-text"></span>${icon('chevronDown')}</button>
      <div class="dr-panel ${align === 'right' ? 'right' : ''}" role="dialog" aria-label="${esc(label)} range">
        <div class="dr-presets">${DateRange.presets.map((p) => `<button type="button" class="dr-opt" data-p="${p.id}"><span>${esc(p.label)}</span><small></small></button>`).join('')}</div>
        <div class="dr-custom"><strong>Custom range</strong>
          <label>From<input type="date" class="input input-sm" data-c="from"></label>
          <label>To<input type="date" class="input input-sm" data-c="to"></label>
          <div class="dr-err"></div>
          <button type="button" class="btn btn-primary btn-sm" data-apply>Apply range</button></div>
      </div></div>`);
    mount.appendChild(wrap);
    const btn = wrap.querySelector('.dr-btn'), panel = wrap.querySelector('.dr-panel');
    const paint = () => {
      const r = DateRange.resolve(sel);
      wrap.querySelector('.dr-text').innerHTML = `<span class="dr-k">${esc(label)}:</span> ${esc(sel.preset === 'custom' ? r.span : r.label)}`;
      btn.title = r.text;
      wrap.querySelectorAll('.dr-opt').forEach((o) => { o.classList.toggle('on', o.dataset.p === sel.preset); const rr = DateRange.resolve({ preset: o.dataset.p }); o.querySelector('small').textContent = rr.from ? rr.span : ''; });
      wrap.querySelector('[data-c=from]').value = r.from || ''; wrap.querySelector('[data-c=to]').value = r.to || '';
      wrap.classList.toggle('active', sel.preset !== 'all');
    };
    const open = (on) => { panel.classList.toggle('open', on); btn.setAttribute('aria-expanded', String(on)); if (on) paint(); };
    const choose = (s, fire = true) => { sel = s; paint(); open(false); if (fire && onChange) onChange({ ...sel }); };
    btn.addEventListener('click', (e) => { e.stopPropagation(); document.querySelectorAll('.dr-panel.open').forEach((x) => x !== panel && x.classList.remove('open')); open(!panel.classList.contains('open')); });
    panel.addEventListener('click', (e) => {
      e.stopPropagation();
      const o = e.target.closest('.dr-opt'); if (o) return choose({ preset: o.dataset.p });
      if (e.target.closest('[data-apply]')) {
        const f = wrap.querySelector('[data-c=from]').value, t = wrap.querySelector('[data-c=to]').value;
        const err = wrap.querySelector('.dr-err');
        if (!f && !t) { err.textContent = 'Pick at least one date.'; return; }
        if (f && t && f > t) { err.textContent = 'From must be on or before To.'; return; }
        err.textContent = ''; choose({ preset: 'custom', from: f || null, to: t || null });
      }
    });
    document.addEventListener('click', () => open(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });
    paint();
    return { get: () => ({ ...sel }), range: () => DateRange.resolve(sel), set: (s, fire = true) => { sel = { ...s }; paint(); if (fire && onChange) onChange({ ...sel }); } };
  }

  /* ---------------- DataTable ---------------- */
  class DataTable {
    constructor(mount, opts) {
      this.el = typeof mount === 'string' ? document.querySelector(mount) : mount;
      this.o = Object.assign({ pageSize: 10, selectable: false, filters: [], searchKeys: null, rowActions: null, bulkActions: [], empty: 'No records found', searchPlaceholder: 'Search…' }, opts);
      const dr0 = this.o.dateFilter ? { preset: this.o.dateFilter.preset || 'all' } : null;
      this.state = { q: '', f: {}, sort: this.o.defaultSort || null, page: 1, sel: new Set(), size: this.o.pageSize, drSel: dr0, dr: dr0 ? DateRange.resolve(dr0) : null };
      this.build(); this.refresh();
    }
    build() {
      const o = this.o;
      this.el.classList.add('dt');
      this.el.innerHTML = `
        <div class="dt-toolbar">
          <div class="dt-search">${icon('search')}<input class="input" type="search" placeholder="${esc(o.searchPlaceholder)}" aria-label="Search"></div>
          <span class="dt-date"></span>
          <div class="dt-filters" style="display:contents"></div>
          <button class="btn btn-ghost btn-sm dt-clear hidden">${icon('x')}Clear</button>
          <span class="dt-count"></span>
        </div>
        <div class="dt-bulk"><span class="dt-selcount"></span><span class="dt-bulk-actions" style="display:flex;gap:6px"></span><button class="btn btn-ghost btn-sm dt-unselect" style="margin-left:auto">Clear selection</button></div>
        <div class="table-wrap"><table class="table"><thead></thead><tbody></tbody></table></div>
        <div class="dt-foot"><div class="dt-size">Rows per page <select class="select input-sm" style="width:auto;display:inline-block;margin-left:6px">${[10, 25, 50, 100].map((n) => `<option ${n === this.state.size ? 'selected' : ''}>${n}</option>`).join('')}</select></div><div class="pager"></div></div>`;
      const q = this.el.querySelector('.dt-search input');
      q.addEventListener('input', Util.debounce(() => { this.state.q = q.value.trim().toLowerCase(); this.state.page = 1; this.refresh(); }, 150));
      this.el.querySelector('.dt-clear').addEventListener('click', () => { this.state.q = ''; q.value = ''; this.state.f = {}; if (this.dr) this.setDateRange({ preset: 'all' }, false); this.renderFilters(); this.state.page = 1; this.refresh(); });
      this.el.querySelector('.dt-size select').addEventListener('change', (e) => { this.state.size = +e.target.value; this.state.page = 1; this.refresh(); });
      this.el.querySelector('.dt-unselect').addEventListener('click', () => { this.state.sel.clear(); this.refresh(); });
      const bulk = this.el.querySelector('.dt-bulk-actions');
      o.bulkActions.forEach((b) => {
        const btn = Util.h(`<button class="btn btn-sm ${b.danger ? 'btn-danger' : ''}">${b.icon ? icon(b.icon) : ''}${esc(b.label)}</button>`);
        btn.addEventListener('click', () => b.onClick([...this.state.sel], this)); bulk.appendChild(btn);
      });
      if (o.dateFilter) {
        this.dr = dateRange(this.el.querySelector('.dt-date'), { value: this.state.drSel, label: o.dateFilter.label, onChange: (sel) => this.setDateRange(sel) });
      } else this.el.querySelector('.dt-date').remove();
      this.renderFilters();
    }
    setDateRange(sel, refresh = true) {
      this.state.drSel = sel; this.state.dr = DateRange.resolve(sel);
      if (this.dr) this.dr.set(sel, false);
      this.state.page = 1; if (refresh) this.refresh();
    }
    dateOf(r) { const d = this.o.dateFilter; return d.value ? d.value(r) : r[d.key]; }
    renderFilters() {
      const box = this.el.querySelector('.dt-filters'); box.innerHTML = '';
      this.o.filters.forEach((f) => {
        const opts = optList(f.options);
        const s = Util.h(`<select class="select" aria-label="${esc(f.label)}"><option value="">${esc(f.label)}: All</option>${opts.map((x) => `<option value="${esc(x.value)}" ${this.state.f[f.key] === String(x.value) ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select>`);
        s.addEventListener('change', () => { if (s.value) this.state.f[f.key] = s.value; else delete this.state.f[f.key]; this.state.page = 1; this.refresh(); });
        box.appendChild(s);
      });
    }
    setFilter(key, val) { if (val) this.state.f[key] = val; else delete this.state.f[key]; this.renderFilters(); this.state.page = 1; this.refresh(); }
    colValue(c, r) { return c.value ? c.value(r) : r[c.key]; }
    filtered() {
      const { q, f, sort } = this.state; const o = this.o;
      let rows = (typeof o.rows === 'function' ? o.rows() : o.rows).slice();
      if (o.dateFilter && this.state.dr && (this.state.dr.from || this.state.dr.to)) rows = rows.filter((r) => DateRange.contains(this.state.dr, this.dateOf(r)));
      Object.entries(f).forEach(([k, v]) => {
        const def = o.filters.find((x) => x.key === k);
        rows = rows.filter((r) => (def && def.match ? def.match(r, v) : String(r[k]) === v));
      });
      if (q) {
        rows = rows.filter((r) => {
          const hay = o.searchKeys ? (typeof o.searchKeys === 'function' ? o.searchKeys(r) : o.searchKeys.map((k) => r[k]).join(' ')) : o.columns.map((c) => this.colValue(c, r)).join(' ');
          return String(hay).toLowerCase().includes(q);
        });
      }
      if (sort) {
        const c = o.columns.find((x) => x.key === sort.key);
        if (c) rows.sort((a, b) => {
          const va = this.colValue(c, a), vb = this.colValue(c, b);
          const n = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va ?? '').localeCompare(String(vb ?? ''), undefined, { numeric: true });
          return sort.dir === 'asc' ? n : -n;
        });
      }
      return rows;
    }
    selected() { return [...this.state.sel]; }
    refresh() {
      const o = this.o, st = this.state;
      const rows = this.filtered(); this._rows = rows;
      const pages = Math.max(1, Math.ceil(rows.length / st.size));
      if (st.page > pages) st.page = pages;
      const pageRows = rows.slice((st.page - 1) * st.size, st.page * st.size);
      const ids = new Set(rows.map((r) => r.id)); [...st.sel].forEach((id) => !ids.has(id) && st.sel.delete(id));

      const thead = this.el.querySelector('thead');
      const allSel = pageRows.length && pageRows.every((r) => st.sel.has(r.id));
      thead.innerHTML = `<tr>${o.selectable ? `<th class="check-col"><input type="checkbox" class="dt-all" aria-label="Select all" ${allSel ? 'checked' : ''}></th>` : ''}
        ${o.columns.map((c) => { const sorted = st.sort && st.sort.key === c.key; const sortable = c.sortable !== false; return `<th class="${c.align === 'num' ? 'num' : ''} ${sortable ? 'sortable' : ''} ${sorted ? 'sorted' : ''}" data-key="${c.key}" style="${c.width ? `width:${c.width}` : ''}">${esc(c.label)}${sortable ? `<span class="sort-ind">${sorted ? (st.sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>` : ''}</th>`; }).join('')}
        ${o.rowActions ? '<th class="actions"><span class="sr-only">Actions</span></th>' : ''}</tr>`;
      thead.querySelectorAll('th.sortable').forEach((th) => th.addEventListener('click', () => {
        const k = th.dataset.key; st.sort = st.sort && st.sort.key === k ? { key: k, dir: st.sort.dir === 'asc' ? 'desc' : 'asc' } : { key: k, dir: 'asc' }; this.refresh();
      }));
      const all = thead.querySelector('.dt-all');
      all && all.addEventListener('change', () => { pageRows.forEach((r) => (all.checked ? st.sel.add(r.id) : st.sel.delete(r.id))); this.refresh(); });

      const tbody = this.el.querySelector('tbody');
      const colspan = o.columns.length + (o.selectable ? 1 : 0) + (o.rowActions ? 1 : 0);
      if (!pageRows.length) {
        tbody.innerHTML = `<tr><td colspan="${colspan}"><div class="empty">${icon('search')}<strong>${esc(o.empty)}</strong>${st.q || Object.keys(st.f).length || (st.dr && st.dr.from) ? 'Try changing the search, date range or filters.' : ''}</div></td></tr>`;
      } else {
        tbody.innerHTML = pageRows.map((r) => `<tr data-id="${esc(r.id)}" class="${o.onRowClick ? 'clickable' : ''} ${st.sel.has(r.id) ? 'selected' : ''}">
          ${o.selectable ? `<td class="check-col"><input type="checkbox" class="dt-row" ${st.sel.has(r.id) ? 'checked' : ''} aria-label="Select row"></td>` : ''}
          ${o.columns.map((c) => `<td class="${c.align === 'num' ? 'num' : ''} ${c.className || ''}">${c.render ? c.render(r) : esc(this.colValue(c, r) ?? '—')}</td>`).join('')}
          ${o.rowActions ? `<td class="actions"><div class="row-actions">${o.rowActions(r).map((a, i) => `<button class="btn btn-ghost btn-icon btn-sm ${a.danger ? 'danger' : ''}" data-act="${i}" title="${esc(a.title)}" aria-label="${esc(a.title)}">${icon(a.icon)}</button>`).join('')}</div></td>` : ''}
        </tr>`).join('');
        tbody.querySelectorAll('tr[data-id]').forEach((tr) => {
          const row = pageRows.find((r) => String(r.id) === tr.dataset.id);
          tr.addEventListener('click', (e) => {
            const actBtn = e.target.closest('[data-act]');
            if (actBtn) { e.stopPropagation(); o.rowActions(row)[+actBtn.dataset.act].onClick(row); return; }
            if (e.target.closest('.check-col')) {
              const cb = tr.querySelector('.dt-row'); if (e.target !== cb) cb.checked = !cb.checked;
              cb.checked ? st.sel.add(row.id) : st.sel.delete(row.id); this.refresh(); return;
            }
            if (e.target.closest('a,button')) return;
            o.onRowClick && o.onRowClick(row);
          });
        });
      }
      // footer / pager
      const pager = this.el.querySelector('.pager');
      const from = rows.length ? (st.page - 1) * st.size + 1 : 0, to = Math.min(st.page * st.size, rows.length);
      let btns = '';
      const range = []; for (let p = 1; p <= pages; p++) if (p === 1 || p === pages || Math.abs(p - st.page) <= 1) range.push(p); else if (range[range.length - 1] !== '…') range.push('…');
      btns += `<span style="margin-right:8px">${from}–${to} of ${Util.num(rows.length)}</span><button data-p="${st.page - 1}" ${st.page === 1 ? 'disabled' : ''} aria-label="Previous page">‹</button>`;
      range.forEach((p) => { btns += p === '…' ? '<span style="padding:0 4px">…</span>' : `<button data-p="${p}" class="${p === st.page ? 'active' : ''}">${p}</button>`; });
      btns += `<button data-p="${st.page + 1}" ${st.page === pages ? 'disabled' : ''} aria-label="Next page">›</button>`;
      pager.innerHTML = btns;
      pager.querySelectorAll('button[data-p]').forEach((b) => b.addEventListener('click', () => { st.page = +b.dataset.p; this.refresh(); }));

      this.el.querySelector('.dt-count').textContent = `${Util.num(rows.length)} record${rows.length === 1 ? '' : 's'}`;
      this.el.querySelector('.dt-clear').classList.toggle('hidden', !(st.q || Object.keys(st.f).length || (st.dr && st.dr.preset !== 'all')));
      const bulk = this.el.querySelector('.dt-bulk');
      bulk.classList.toggle('show', o.selectable && st.sel.size > 0);
      this.el.querySelector('.dt-selcount').textContent = `${st.sel.size} selected`;
      o.onRefresh && o.onRefresh(rows);
    }
  }

  /* ---------------- Export menu helper ---------------- */
  function exportButton(container, { onExcel, onPdf, onCsv, onPrint, label = 'Export' }) {
    const btn = Util.h(`<button class="btn">${icon('download')}${esc(label)}${icon('chevronDown')}</button>`);
    container.appendChild(btn);
    const items = [];
    if (onExcel) items.push(`<button class="menu-item" data-x="excel">${icon('excel')}Excel (.xlsx)</button>`);
    if (onCsv) items.push(`<button class="menu-item" data-x="csv">${icon('table')}CSV (.csv)</button>`);
    if (onPdf) items.push(`<button class="menu-item" data-x="pdf">${icon('pdf')}PDF document</button>`);
    if (onPrint) items.push(`<div class="menu-sep"></div><button class="menu-item" data-x="print">${icon('printer')}Print</button>`);
    const menu = dropdown(btn, items.join(''));
    menu.addEventListener('click', (e) => {
      const x = e.target.closest('[data-x]'); if (!x) return;
      ({ excel: onExcel, pdf: onPdf, csv: onCsv, print: onPrint })[x.dataset.x]();
    });
    return btn;
  }

  /* ---------------- Generic CRUD page ---------------- */
  function crud(cfg) {
    const c = Object.assign({ scoped: true, pageSize: 10, idWidth: 4 }, cfg);
    const can = (a) => Auth.can(c.module, a);
    const rowsFn = () => (c.rows ? c.rows() : c.scoped ? Auth.scoped(c.collection) : Store.all(c.collection));
    const actions = document.querySelector(c.actionsMount || '#page-actions');

    const exportCols = () => (c.exportColumns ? (typeof c.exportColumns === 'function' ? c.exportColumns() : c.exportColumns) : c.columns.filter((x) => x.export !== false).map((x) => ({ label: x.label, value: x.exportValue || x.value || ((r) => r[x.key]) })));
    const doExport = (kind) => {
      const rows = table.filtered();
      if (!rows.length) return toast('Nothing to export for the current filters.', 'info');
      const cols = kind === 'pdf' && c.pdfColumns ? c.pdfColumns : exportCols();
      const name = c.exportName || c.entityPlural || c.entity;
      if (kind === 'excel') Export.excel(name, [{ name, columns: cols, rows }]);
      else if (kind === 'csv') Export.csv(name, cols, rows);
      else Export.pdf({ title: c.pdfTitle || name, subtitle: `${rows.length} records`, columns: cols, rows, orientation: cols.length > 6 ? 'landscape' : 'portrait', filename: name });
      Store.log('Exported', c.module, '—', `${name} (${kind.toUpperCase()}, ${rows.length} rows)`);
    };

    if (actions) {
      if (c.import && can('create')) {
        const b = Util.h(`<button class="btn">${icon('upload')}Import</button>`); b.addEventListener('click', openImport); actions.appendChild(b);
      }
      if (can('export')) exportButton(actions, { onExcel: () => doExport('excel'), onCsv: () => doExport('csv'), onPdf: () => doExport('pdf') });
      if (can('create')) {
        const b = Util.h(`<button class="btn btn-primary">${icon('plus')}Add ${esc(c.entity)}</button>`); b.addEventListener('click', () => openForm()); actions.appendChild(b);
      }
    }

    function renderStats(rows) {
      if (!c.stats || !c.statsMount) return;
      const box = document.querySelector(c.statsMount);
      box.innerHTML = c.stats(rows).map((s) => `<div class="card kpi"><div class="kpi-label">${s.icon ? `<span class="kpi-icon">${icon(s.icon)}</span>` : ''}${esc(s.label)}</div><div class="kpi-value">${s.value}</div>${s.meta ? `<div class="kpi-meta">${s.meta}</div>` : ''}</div>`).join('');
    }

    const table = new DataTable(c.mount || '#table', {
      columns: c.columns, rows: rowsFn, filters: c.filters || [], searchKeys: c.searchKeys, pageSize: c.pageSize, defaultSort: c.defaultSort,
      searchPlaceholder: c.searchPlaceholder || `Search ${(c.entityPlural || c.entity).toLowerCase()}…`,
      empty: `No ${(c.entityPlural || c.entity).toLowerCase()} found`,
      selectable: can('delete') || (c.bulkActions && c.bulkActions.length),
      bulkActions: [...(c.bulkActions || []), ...(can('delete') ? [{ label: 'Delete selected', icon: 'trash', danger: true, onClick: (ids) => bulkDelete(ids) }] : [])],
      onRowClick: (r) => openDetail(r),
      rowActions: (r) => {
        const a = [{ icon: 'eye', title: 'View details', onClick: openDetail }];
        if (c.rowActionsExtra) a.push(...c.rowActionsExtra(r));
        if (can('edit') && (!c.canEdit || c.canEdit(r))) a.push({ icon: 'edit', title: 'Edit', onClick: (row) => openForm(row) });
        if (can('delete')) a.push({ icon: 'trash', title: 'Delete', danger: true, onClick: (row) => del(row) });
        return a;
      },
      dateFilter: c.dateFilter,
      onRefresh: (rows) => { renderStats(c.dateFilter ? rows : rowsFn()); c.onRefresh && c.onRefresh(rows); },
    });

    function openForm(existing) {
      const isEdit = !!existing;
      const init = isEdit ? (c.toForm ? c.toForm(existing) : { ...existing }) : (c.defaults ? c.defaults() : {});
      const f = form((vals) => (typeof c.fields === 'function' ? c.fields(vals, existing) : c.fields), init);
      modal({
        title: `${isEdit ? 'Edit' : 'Add'} ${c.entity}`, subtitle: isEdit ? `${esc(existing.id)} · ${esc(c.titleOf ? c.titleOf(existing) : existing.name || '')}` : c.formSubtitle || 'Fields marked * are required.',
        body: f.el, size: c.formSize || '',
        buttons: [
          { label: 'Cancel' },
          ...(isEdit || !c.noSaveAddAnother ? (!isEdit ? [{ label: 'Save & add another', onClick: (api) => save(api, true) }] : []) : []),
          { label: isEdit ? 'Save changes' : `Create ${c.entity}`, cls: 'btn-primary', icon: 'check', onClick: (api) => save(api, false) },
        ],
      });
      function save(api, again) {
        if (!f.validate()) return;
        const vals = f.values();
        const err = c.validate ? c.validate(vals, existing) : null;
        if (err) { if (typeof err === 'object') f.setError(err.key, err.msg); else toast(err, 'error'); return; }
        const rec = c.toRecord ? c.toRecord({ ...vals }, existing) : { ...vals };
        const title = c.titleOf ? c.titleOf({ ...existing, ...rec }) : rec.name;
        if (isEdit) { Store.update(c.collection, existing.id, rec, title); toast(`${c.entity} updated`); }
        else { rec.id = Store.nextId(c.collection, c.idPrefix, c.idWidth); Store.insert(c.collection, rec, title); toast(`${c.entity} created`); }
        api.close(); table.refresh(); c.afterSave && c.afterSave(rec);
        if (again) openForm();
      }
    }

    function openDetail(row) {
      const btns = [];
      if (can('delete')) btns.push({ label: 'Delete', cls: 'btn-ghost left', icon: 'trash', onClick: (api) => { api.close(); del(row); } });
      btns.push({ label: 'Close' });
      if (can('edit') && (!c.canEdit || c.canEdit(row))) btns.push({ label: 'Edit', cls: 'btn-primary', icon: 'edit', onClick: (api) => { api.close(); openForm(Store.get(c.collection, row.id)); } });
      drawer({ title: c.titleOf ? c.titleOf(row) : row.name, subtitle: `${esc(c.entity)} · ${esc(row.id)}`, body: c.detail ? c.detail(row) : autoDetail(row), buttons: btns });
    }
    function autoDetail(row) {
      return `<dl class="dl">${c.columns.map((col) => `<dt>${esc(col.label)}</dt><dd>${col.render ? col.render(row) : esc(row[col.key] ?? '—')}</dd>`).join('')}</dl>`;
    }
    async function del(row) {
      const block = c.canDelete ? c.canDelete(row) : true;
      if (block !== true) return toast(block || 'This record cannot be deleted.', 'error');
      const ok = await confirm({ title: `Delete ${c.entity.toLowerCase()}?`, message: `<strong>${esc(c.titleOf ? c.titleOf(row) : row.name)}</strong> (${esc(row.id)}) will be removed permanently. This action cannot be undone.` });
      if (!ok) return;
      Store.remove(c.collection, row.id, c.titleOf ? c.titleOf(row) : row.name); table.refresh(); toast(`${c.entity} deleted`);
    }
    async function bulkDelete(ids) {
      const blocked = ids.map((id) => Store.get(c.collection, id)).filter((r) => c.canDelete && c.canDelete(r) !== true);
      if (blocked.length) return toast(`${blocked.length} selected record(s) cannot be deleted.`, 'error');
      const ok = await confirm({ title: `Delete ${ids.length} records?`, message: `The selected ${(c.entityPlural || c.entity).toLowerCase()} will be removed permanently.` });
      if (!ok) return;
      Store.remove(c.collection, ids); table.state.sel.clear(); table.refresh(); toast(`${ids.length} records deleted`);
    }

    function openImport() {
      const tpl = c.import.columns;
      let parsed = [];
      const body = Util.h(`<div>
        <p class="secondary" style="margin-bottom:14px">Upload an Excel (.xlsx) or CSV file whose first row contains these headers. Rows are validated before import.</p>
        <div class="chips" style="margin-bottom:14px">${tpl.map((t) => `<span class="chip">${esc(t.label)}</span>`).join('')}</div>
        <label class="dropzone" style="display:block">${icon('upload')}<div><strong>Choose a file</strong> or drag it here</div><div class="muted" style="font-size:12px">.xlsx, .xls or .csv</div><input type="file" accept=".xlsx,.xls,.csv" class="sr-only"></label>
        <div class="imp-result" style="margin-top:14px"></div></div>`);
      const m = modal({
        title: `Import ${c.entityPlural || c.entity}`, body, buttons: [
          { label: 'Download template', cls: 'btn-ghost left', icon: 'download', onClick: () => Export.excel(`${c.entityPlural || c.entity} import template`, [{ name: 'Template', columns: tpl.map((t) => ({ label: t.label, value: () => '' })), rows: [c.import.sample || {}] }]) },
          { label: 'Cancel' },
          { label: 'Import records', cls: 'btn-primary', icon: 'check', onClick: (api) => {
            if (!parsed.length) return toast('Choose a file with at least one valid row.', 'error');
            parsed.forEach((rec) => { rec.id = Store.nextId(c.collection, c.idPrefix, c.idWidth); Store.data[c.collection].unshift(rec); });
            Store.save(); Store.log('Imported', c.module, '—', `${parsed.length} ${c.entityPlural || c.entity}`);
            api.close(); table.refresh(); toast(`${parsed.length} records imported`);
          } },
        ],
      });
      const input = body.querySelector('input[type=file]'); const dz = body.querySelector('.dropzone');
      ['dragover', 'dragenter'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('over'); }));
      ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, () => dz.classList.remove('over')));
      dz.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) handle(e.dataTransfer.files[0]); });
      input.addEventListener('change', () => input.files[0] && handle(input.files[0]));
      async function handle(file) {
        const out = body.querySelector('.imp-result');
        try {
          const rows = await Export.readFile(file);
          const errors = []; parsed = [];
          rows.forEach((raw, i) => {
            const obj = {}; tpl.forEach((t) => { const k = Object.keys(raw).find((h) => h.trim().toLowerCase() === t.label.toLowerCase()); obj[t.key] = k ? String(raw[k]).trim() : ''; });
            const res = c.import.map(obj);
            if (res.error) errors.push(`Row ${i + 2}: ${res.error}`); else parsed.push(res.record);
          });
          out.innerHTML = `<div class="card" style="padding:12px 14px"><strong>${esc(file.name)}</strong><div style="margin-top:6px"><span class="badge good">${parsed.length} ready to import</span> ${errors.length ? `<span class="badge bad">${errors.length} with errors</span>` : ''}</div>${errors.length ? `<ul class="muted" style="margin:8px 0 0;padding-left:18px;font-size:12.5px;max-height:120px;overflow:auto">${errors.slice(0, 20).map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}</div>`;
        } catch (e) { out.innerHTML = `<span class="badge bad">Could not read file: ${esc(e.message)}</span>`; }
      }
      return m;
    }

    return { table, openForm, openDetail, refresh: () => table.refresh(), doExport };
  }

  /* ---------------- small render helpers ---------------- */
  const statusTone = {
    Active: 'good', Enrolled: 'good', 'Re-enrolled': 'info', Verified: 'good', Functional: 'good', Closed: 'plain', Yes: 'good', Excellent: 'good', Good: 'good',
    Submitted: 'info', 'Set up': 'info', Proposal: 'info', Prospect: 'info', 'Passed Out': 'brand', Partial: 'warn', Okay: 'warn', Fair: 'warn',
    Draft: 'warn', Migrated: 'warn', 'Not started': 'warn', Lapsed: 'warn', Inactive: 'plain',
    Dropout: 'bad', Poor: 'bad', No: 'plain', Rejected: 'bad',
  };
  const badge = (s) => (s ? `<span class="badge ${statusTone[s] || ''}">${esc(s)}</span>` : '<span class="muted">—</span>');
  const programChip = (pid) => { const p = Store.program(pid); return p ? `<span class="chip"><span class="dot" style="background:var(--series-${p.slot})"></span>${esc(p.name)}</span>` : '<span class="muted">—</span>'; };
  const avatar = (name, size) => `<span class="avatar" style="background:${Util.avatarColor(name)};${size ? `width:${size}px;height:${size}px` : ''}">${esc(Util.initials(name))}</span>`;
  const who = (name, sub) => `<div class="who">${avatar(name)}<div class="who-text"><strong>${esc(name)}</strong>${sub ? `<span>${esc(sub)}</span>` : ''}</div></div>`;
  const progress = (v, max) => { const p = max ? Math.min(100, Math.round((v / max) * 100)) : 0; return `<div class="progress-row"><div class="progress" style="flex:1"><span style="width:${p}%"></span></div><small>${p}%</small></div>`; };
  const kpiTiles = (list) => list.map((s) => `<div class="card kpi"><div class="kpi-label">${s.icon ? `<span class="kpi-icon">${icon(s.icon)}</span>` : ''}${esc(s.label)}</div><div class="kpi-value">${s.value}</div>${s.meta ? `<div class="kpi-meta">${s.meta}</div>` : ''}</div>`).join('');
  const programOptions = () => Auth.programs().map((p) => ({ value: p.id, label: p.name }));
  const locationOptions = (pid) => Store.all('schools').filter((s) => (!pid || s.program === pid) && Auth.inScope(s)).map((s) => ({ value: s.id, label: s.name }));

  window.UI = { dateRange, icon, logo, toast, modal, drawer, confirm, dropdown, form, DataTable, crud, exportButton, badge, programChip, avatar, who, progress, kpiTiles, programOptions, locationOptions, optList };
})();
