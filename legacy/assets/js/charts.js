/* ==========================================================================
   Charts — thin wrapper over Chart.js using the validated categorical
   palette (CSS --series-N tokens). Every chart card has a Chart | Table
   toggle so values are never colour-only, and re-renders on theme change.
   ========================================================================== */
(function () {
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const series = (i) => css(`--series-${i}`);
  const programColor = (pid) => { const p = Store.program(pid); return series(p ? p.slot : 8); };
  const alpha = (hex, a) => { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

  function baseOptions(type, horizontal) {
    const ink2 = css('--ink-2'), ink3 = css('--ink-3'), grid = css('--chart-grid'), axis = css('--chart-axis');
    const valueAxis = { beginAtZero: true, grid: { color: grid, drawTicks: false }, border: { display: false }, ticks: { color: ink3, padding: 8, font: { size: 11 }, callback: (v) => Util.num(v) } };
    const catAxis = { grid: { display: false }, border: { color: axis }, ticks: { color: ink2, font: { size: 11.5 }, autoSkip: true, maxRotation: 0 } };
    return {
      responsive: true, maintainAspectRatio: false,
      interaction: type === 'line' ? { mode: 'index', intersect: false } : { mode: 'nearest', intersect: true },
      layout: { padding: { top: 4, right: 8 } },
      plugins: {
        legend: { position: 'top', align: 'start', labels: { color: ink2, boxWidth: 10, boxHeight: 10, useBorderRadius: true, borderRadius: 3, padding: 14, font: { size: 12 } } },
        tooltip: {
          backgroundColor: css('--surface'), titleColor: css('--ink'), bodyColor: css('--ink-2'), borderColor: css('--border-strong'), borderWidth: 1,
          padding: 10, cornerRadius: 8, boxPadding: 4, usePointStyle: true, titleFont: { weight: '600' },
          callbacks: { label: (ctx) => ` ${ctx.dataset.label ? ctx.dataset.label + ': ' : ''}${Util.num(ctx.parsed[horizontal ? 'x' : 'y'] ?? ctx.parsed)}` },
        },
      },
      scales: type === 'doughnut' ? {} : horizontal ? { x: valueAxis, y: catAxis } : { x: catAxis, y: valueAxis },
      datasets: { bar: { maxBarThickness: 22, categoryPercentage: 0.72, barPercentage: 0.9 } },
      elements: {
        bar: { borderRadius: 4, borderSkipped: 'start' },
        line: { borderWidth: 2, tension: 0.35, cubicInterpolationMode: 'monotone' },
        point: { radius: 3, hoverRadius: 6, borderWidth: 2, backgroundColor: css('--surface') },
      },
      font: { family: css('--font') },
    };
  }

  function merge(a, b) { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; } return a; }

  const registry = new Set();
  function make(canvas, build) {
    const entry = { canvas, build, chart: null };
    entry.render = () => {
      if (!window.Chart) return;
      if (entry.chart) entry.chart.destroy();
      Chart.defaults.font.family = css('--font');
      const cfg = build();
      const opts = merge(baseOptions(cfg.type, cfg.horizontal), cfg.options || {});
      if (cfg.horizontal) opts.indexAxis = 'y';
      if (cfg.stacked) { opts.scales.x.stacked = true; opts.scales.y.stacked = true; }
      if (cfg.hideLegend || (cfg.data.datasets.length < 2 && cfg.type !== 'doughnut')) opts.plugins.legend.display = false;
      cfg.data.datasets.forEach((d) => {
        if (cfg.type === 'bar' && cfg.stacked) { d.borderColor = css('--surface'); d.borderWidth = { top: 0, bottom: 0, left: cfg.horizontal ? 2 : 0, right: 0 }; d.borderSkipped = false; d.borderRadius = 3; }
        if (cfg.type === 'line') { d.pointBorderColor = d.borderColor; d.pointBackgroundColor = css('--surface'); }
      });
      // paint the card surface behind the plot so exported PNGs (PDF reports) aren't transparent
      const bg = { id: 'surfaceFill', beforeDraw: (c) => { const x = c.ctx; x.save(); x.globalCompositeOperation = 'destination-over'; x.fillStyle = css('--surface'); x.fillRect(0, 0, c.width, c.height); x.restore(); } };
      entry.chart = new Chart(canvas, { type: cfg.type, data: cfg.data, options: opts, plugins: [bg] });
    };
    entry.render(); registry.add(entry);
    return entry;
  }
  document.addEventListener('themechange', () => registry.forEach((e) => (document.body.contains(e.canvas) ? e.render() : registry.delete(e))));

  const tableHtml = (t, extraCls = '') => `<table class="table compact ${extraCls}"><thead><tr>${t.columns.map((c) => `<th class="${c.num ? 'num' : ''}">${Util.esc(c.label)}</th>`).join('')}</tr></thead>
    <tbody>${t.rows.map((r) => `<tr>${t.columns.map((c) => `<td class="${c.num ? 'num' : ''}">${Util.esc(c.num ? Util.num(r[c.key]) : r[c.key])}</td>`).join('')}</tr>`).join('')}</tbody>
    ${t.rows.length > 1 && t.columns.some((c) => c.num) ? `<tfoot><tr>${t.columns.map((c, i) => `<td class="${c.num ? 'num' : ''}">${i === 0 ? 'Total' : c.num && !c.noTotal ? Util.num(Util.sum(t.rows, (r) => r[c.key])) : ''}</td>`).join('')}</tr></tfoot>` : ''}</table>`;

  /** Full-screen view: large chart on top, complete data table underneath, with downloads. */
  function popout(o) {
    const sub = typeof o.sub === 'function' ? o.sub() : o.sub || '';
    const body = Util.h(`<div class="pop-wrap"><div class="pop-bar"><div class="seg" role="tablist" aria-label="View"><button class="active" data-v="chart" role="tab">Chart</button><button data-v="table" role="tab">Table</button></div><span class="muted pop-count"></span></div>
      <div class="pop-chart"><canvas role="img" aria-label="${Util.esc(o.title)}"></canvas></div><div class="pop-table hidden"></div></div>`);
    let entry = null;
    const m = UI.modal({
      title: o.title, subtitle: sub, size: 'full', body,
      buttons: [
        { label: 'Download PNG', cls: 'btn-ghost left', icon: 'image', onClick: () => { if (!entry || !entry.chart) return; const a = document.createElement('a'); a.href = entry.chart.toBase64Image('image/png', 1); a.download = `${o.title.replace(/[^\w]+/g, '_')}.png`; a.click(); } },
        ...(Auth.can(o.module || 'dashboard', 'export') || Auth.can('reports', 'export') ? [
          { label: 'Excel', cls: 'btn-ghost', icon: 'excel', onClick: () => { const t = o.table(); Export.excel(o.title, [{ name: o.title.slice(0, 31), title: `${o.title}${sub ? ' — ' + sub.replace(/<[^>]+>/g, '') : ''}`, columns: t.columns.map((c) => ({ label: c.label, value: (r) => r[c.key] })), rows: t.rows }]); } },
          { label: 'CSV', cls: 'btn-ghost', icon: 'table', onClick: () => { const t = o.table(); Export.csv(o.title, t.columns.map((c) => ({ label: c.label, value: (r) => r[c.key] })), t.rows); } },
        ] : []),
        { label: 'Close', cls: 'btn-primary' },
      ],
      onClose: () => { if (entry && entry.chart) entry.chart.destroy(); registry.delete(entry); },
    });
    const t0 = o.table();
    m.body.querySelector('.pop-table').innerHTML = tableHtml(t0);
    m.body.querySelector('.pop-count').textContent = `${t0.rows.length} row${t0.rows.length === 1 ? '' : 's'}`;
    m.body.querySelectorAll('.pop-bar .seg button').forEach((b) => b.addEventListener('click', () => {
      m.body.querySelectorAll('.pop-bar .seg button').forEach((x) => x.classList.toggle('active', x === b));
      const isTable = b.dataset.v === 'table';
      m.body.querySelector('.pop-chart').classList.toggle('hidden', isTable);
      m.body.querySelector('.pop-table').classList.toggle('hidden', !isTable);
    }));
    entry = make(m.body.querySelector('canvas'), () => {
      const cfg = o.build();
      return { ...cfg, options: merge(merge({}, cfg.options || {}), { plugins: { legend: { labels: { font: { size: 13 } } } }, scales: cfg.type === 'doughnut' ? {} : { x: { ticks: { autoSkip: true, font: { size: 12 } } } } }) };
    });
  }

  /**
   * card(mount, { title, sub (string | fn), height:'tall'|'short'|'', build:()=>chartCfg, table:()=>({columns,rows}), module })
   * Every card gets Chart | Table toggle and a pop-out (full screen) button.
   */
  function card(mount, o) {
    const el = typeof mount === 'string' ? document.querySelector(mount) : mount;
    el.classList.add('card');
    const subHtml = () => (typeof o.sub === 'function' ? o.sub() : o.sub || '');
    el.innerHTML = `<div class="card-head"><div><h2>${Util.esc(o.title)}</h2><div class="sub"></div></div>
      <div class="card-tools no-print"><div class="seg" role="tablist" aria-label="View"><button class="active" data-v="chart" role="tab">Chart</button><button data-v="table" role="tab">Table</button></div>
      <button class="btn btn-ghost btn-icon btn-sm pop-btn" title="Open full screen" aria-label="Open ${Util.esc(o.title)} full screen">${UI.icon('expand')}</button></div></div>
      <div class="card-body"><div class="chart-box ${o.height || ''}"><canvas role="img" aria-label="${Util.esc(o.title)}"></canvas></div><div class="chart-table hidden"></div></div>`;
    const canvas = el.querySelector('canvas'), box = el.querySelector('.chart-box'), tbl = el.querySelector('.chart-table');
    const paintSub = () => { const s = subHtml(); const n = el.querySelector('.card-head .sub'); n.innerHTML = s; n.hidden = !s; };
    paintSub();
    const entry = make(canvas, o.build);
    const renderTable = () => { tbl.innerHTML = tableHtml(o.table()); };
    el.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
      el.querySelectorAll('.seg button').forEach((x) => x.classList.toggle('active', x === b));
      const isTable = b.dataset.v === 'table'; box.classList.toggle('hidden', isTable); tbl.classList.toggle('hidden', !isTable);
      if (isTable) renderTable();
    }));
    el.querySelector('.pop-btn').addEventListener('click', () => popout(o));
    return {
      update() { paintSub(); entry.render(); if (!tbl.classList.contains('hidden')) renderTable(); },
      image() { return entry.chart ? entry.chart.toBase64Image('image/jpeg', 0.92) : null; },
      ratio() { return canvas.height / canvas.width; },
      table: o.table,
      popout: () => popout(o),
    };
  }

  window.Charts = { css, series, programColor, alpha, make, card, popout };
})();
