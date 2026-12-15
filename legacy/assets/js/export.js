/* ==========================================================================
   Export — Excel (SheetJS), PDF (jsPDF + AutoTable), CSV, file import.
   Libraries are lazy-loaded from the CDN the first time they're needed;
   if the CDN is unreachable we fall back to CSV / browser print.
   ========================================================================== */
(function () {
  const LIBS = {
    xlsx: ['https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'],
    pdf: ['https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js', 'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'],
  };
  const loaded = {};
  function loadScript(src) {
    if (loaded[src]) return loaded[src];
    loaded[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete loaded[src]; rej(new Error('Could not load ' + src)); }; document.head.appendChild(s); });
    return loaded[src];
  }
  async function ensure(kind) { for (const src of LIBS[kind]) await loadScript(src); }

  const stamp = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
  const fileName = (name, ext) => `${String(name).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_')}_${stamp()}.${ext}`;
  const cell = (col, row) => { const v = typeof col.value === 'function' ? col.value(row) : row[col.key]; return v === undefined || v === null ? '' : v; };
  const strip = (v) => (typeof v === 'string' ? v.replace(/<[^>]*>/g, '') : v);

  const Export = {
    ensure,
    /** sheets: [{ name, columns:[{label, value(row)|key}], rows, title? }] */
    async excel(name, sheets) {
      try { await ensure('xlsx'); } catch (e) { UI.toast('Excel library unavailable offline — exported CSV instead.', 'info'); return this.csv(name, sheets[0].columns, sheets[0].rows); }
      const wb = XLSX.utils.book_new();
      const org = Store.data.org; const u = Auth.user();
      sheets.forEach((s) => {
        const head = [[`${org.name} — ${s.title || s.name}`], [`Generated ${Util.dateTime(new Date().toISOString())} by ${u ? u.name : '—'}`], []];
        const aoa = [...head, s.columns.map((c) => c.label), ...s.rows.map((r) => s.columns.map((c) => strip(cell(c, r))))];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        ws['!cols'] = s.columns.map((c, i) => ({ wch: Math.min(48, Math.max(c.label.length + 2, ...s.rows.slice(0, 200).map((r) => String(strip(cell(c, r))).length + 1), 8)) }));
        ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(0, s.columns.length - 1) } }];
        ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 3, c: 0 }, e: { r: 3 + s.rows.length, c: s.columns.length - 1 } }) };
        XLSX.utils.book_append_sheet(wb, ws, String(s.name).replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Sheet');
      });
      XLSX.writeFile(wb, fileName(name, 'xlsx'));
      UI.toast('Excel file downloaded');
    },
    csv(name, columns, rows) {
      const q = (v) => { v = String(strip(v) ?? ''); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
      const text = [columns.map((c) => q(c.label)).join(','), ...rows.map((r) => columns.map((c) => q(cell(c, r))).join(','))].join('\r\n');
      this.download(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }), fileName(name, 'csv'));
      UI.toast('CSV file downloaded');
    },
    download(blob, name) {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    },
    /**
     * pdf({ title, subtitle, filename, orientation, columns, rows })            — single table
     * pdf({ title, sections:[{ heading, columns, rows } | { heading, image, ratio } | { heading, kpis:[{label,value}] }] })
     */
    async pdf(opts) {
      try { await ensure('pdf'); } catch (e) { UI.toast('PDF library unavailable offline — opening print dialog.', 'info'); window.print(); return; }
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: opts.orientation || 'portrait', unit: 'pt', format: 'a4' });
      const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 36;
      const org = Store.data.org; const u = Auth.user();
      const pdfText = (v) => String(strip(v) ?? '').replace(/₹/g, 'Rs. ').replace(/[^\x00-\xFF–—‘’“”•…]/g, '');
      // header band
      doc.setFillColor(245, 163, 26); doc.rect(0, 0, W, 64, 'F');
      doc.setTextColor(43, 28, 0); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(pdfText(org.name), M, 28);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.text(pdfText(`${org.address}  ·  ${org.email}`), M, 45);
      doc.setFontSize(9); doc.text(pdfText(`Generated ${Util.dateTime(new Date().toISOString())} · ${u ? u.name : ''}`), W - M, 45, { align: 'right' });
      doc.setTextColor(26, 26, 24); doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(pdfText(opts.title), M, 92);
      let y = 92;
      if (opts.subtitle) { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(82, 81, 78); doc.text(pdfText(opts.subtitle), M, 108); y = 108; }
      y += 14;
      const sections = opts.sections || [{ columns: opts.columns, rows: opts.rows }];
      const tableStyle = {
        theme: 'grid', styles: { fontSize: 8.5, cellPadding: 4, lineColor: [227, 226, 218], lineWidth: 0.5, textColor: [26, 26, 24] },
        headStyles: { fillColor: [240, 239, 234], textColor: [26, 26, 24], fontStyle: 'bold' }, alternateRowStyles: { fillColor: [250, 250, 247] }, margin: { left: M, right: M },
      };
      sections.forEach((s) => {
        if (y > H - 120) { doc.addPage(); y = M; }
        if (s.heading) { doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(163, 95, 0); doc.text(pdfText(s.heading), M, y + 6); y += 16; }
        if (s.kpis) {
          const n = s.kpis.length, gap = 8, bw = (W - 2 * M - gap * (n - 1)) / n;
          s.kpis.forEach((k, i) => {
            const x = M + i * (bw + gap);
            doc.setDrawColor(227, 226, 218); doc.setFillColor(250, 250, 247); doc.roundedRect(x, y, bw, 48, 4, 4, 'FD');
            doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(82, 81, 78); doc.text(pdfText(k.label), x + 8, y + 16, { maxWidth: bw - 12 });
            doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(26, 26, 24); doc.text(pdfText(k.value), x + 8, y + 38);
          });
          y += 64;
        } else if (s.image) {
          const w = W - 2 * M, h = w * (s.ratio || 0.4);
          if (y + h > H - M) { doc.addPage(); y = M; }
          doc.addImage(s.image, /^data:image\/jpe?g/.test(s.image) ? 'JPEG' : 'PNG', M, y, w, h); y += h + 16;
        } else {
          doc.autoTable({ ...tableStyle, startY: y, head: [s.columns.map((c) => pdfText(c.label))], body: s.rows.map((r) => s.columns.map((c) => pdfText(cell(c, r)))) });
          y = doc.lastAutoTable.finalY + 22;
        }
      });
      const pages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pages; i++) {
        doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(133, 131, 123);
        doc.text(pdfText(`${org.name} · Confidential — for internal use`), M, H - 18);
        doc.text(`Page ${i} of ${pages}`, W - M, H - 18, { align: 'right' });
      }
      doc.save(fileName(opts.filename || opts.title, 'pdf'));
      UI.toast('PDF downloaded');
    },
    /** Parse .xlsx/.xls/.csv into array of objects keyed by header row */
    async readFile(file) {
      if (/\.csv$/i.test(file.name)) {
        const text = await file.text();
        const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
        const parse = (l) => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
        const head = parse(lines[0]);
        return lines.slice(1).map((l) => { const v = parse(l); const o = {}; head.forEach((h, i) => (o[h] = v[i] ?? '')); return o; });
      }
      await ensure('xlsx');
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
      // Our own exports have a 3-line title block — find the real header row
      const hi = aoa.findIndex((r) => r.filter((x) => String(x).trim()).length >= 2);
      const head = aoa[hi].map((h) => String(h));
      return aoa.slice(hi + 1).filter((r) => r.some((x) => String(x).trim())).map((r) => { const o = {}; head.forEach((h, i) => (o[h] = r[i] instanceof Date ? r[i].toISOString().slice(0, 10) : r[i])); return o; });
    },
  };
  window.Export = Export;
})();
