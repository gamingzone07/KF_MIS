/* ==========================================================================
   Export — Excel (SheetJS), PDF (jsPDF + AutoTable), CSV, and file import.
   The heavy libraries are code-split and only downloaded on first use.
   ========================================================================== */
import { db } from '@/store/db';
import { auth } from '@/store/auth';
import { toast } from '@/components/ui/toast';
import { fmtDateTime } from './util';

export interface ExportColumn<T = unknown> {
  label: string;
  value?: (row: T) => unknown;
  key?: string;
}
export interface Sheet<T = unknown> { name: string; title?: string; columns: ExportColumn<T>[]; rows: T[] }

export type PdfSection<T = unknown> =
  | { heading?: string; columns: ExportColumn<T>[]; rows: T[] }
  | { heading?: string; image: string; ratio?: number }
  | { heading?: string; kpis: { label: string; value: string }[] };

export interface PdfOptions<T = unknown> {
  title: string;
  subtitle?: string;
  filename?: string;
  orientation?: 'portrait' | 'landscape';
  columns?: ExportColumn<T>[];
  rows?: T[];
  sections?: PdfSection<T>[];
}

const stamp = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
const fileName = (name: string, ext: string) => `${String(name).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_')}_${stamp()}.${ext}`;
function cell<T>(col: ExportColumn<T>, row: T): unknown {
  const v = typeof col.value === 'function' ? col.value(row) : (row as Record<string, unknown>)[col.key ?? ''];
  return v === undefined || v === null ? '' : v;
}
const strip = (v: unknown) => (typeof v === 'string' ? v.replace(/<[^>]*>/g, '') : v);

export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export function exportCsv<T>(name: string, columns: ExportColumn<T>[], rows: T[]) {
  const q = (v: unknown) => { const s = String(strip(v) ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const text = [columns.map((c) => q(c.label)).join(','), ...rows.map((r) => columns.map((c) => q(cell(c, r))).join(','))].join('\r\n');
  download(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }), fileName(name, 'csv'));
  toast('CSV file downloaded');
}

/** sheets: [{ name, columns:[{label, value(row)|key}], rows, title? }] */
export async function exportExcel<T>(name: string, sheets: Sheet<T>[]) {
  let XLSX: typeof import('xlsx');
  try { XLSX = await import('xlsx'); } catch {
    toast('Excel library unavailable — exported CSV instead.', 'info');
    return exportCsv(name, sheets[0].columns, sheets[0].rows);
  }
  const wb = XLSX.utils.book_new();
  const org = db.data.org; const u = auth.user();
  sheets.forEach((s) => {
    const head = [[`${org.name} — ${s.title || s.name}`], [`Generated ${fmtDateTime(new Date().toISOString())} by ${u ? u.name : '—'}`], []];
    const aoa = [...head, s.columns.map((c) => c.label), ...s.rows.map((r) => s.columns.map((c) => strip(cell(c, r))))];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = s.columns.map((c) => ({ wch: Math.min(48, Math.max(c.label.length + 2, ...s.rows.slice(0, 200).map((r) => String(strip(cell(c, r))).length + 1), 8)) }));
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(0, s.columns.length - 1) } }];
    ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 3, c: 0 }, e: { r: 3 + s.rows.length, c: s.columns.length - 1 } }) };
    XLSX.utils.book_append_sheet(wb, ws, String(s.name).replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Sheet');
  });
  XLSX.writeFile(wb, fileName(name, 'xlsx'));
  toast('Excel file downloaded');
}

/**
 * exportPdf({ title, subtitle, filename, orientation, columns, rows })            — single table
 * exportPdf({ title, sections:[{ heading, columns, rows } | { heading, image, ratio } | { heading, kpis }] })
 */
export async function exportPdf<T>(opts: PdfOptions<T>) {
  let jsPDF: typeof import('jspdf').jsPDF;
  let autoTable: typeof import('jspdf-autotable').default;
  try {
    jsPDF = (await import('jspdf')).jsPDF;
    autoTable = (await import('jspdf-autotable')).default;
  } catch {
    toast('PDF library unavailable — opening print dialog.', 'info');
    window.print();
    return;
  }
  const doc = new jsPDF({ orientation: opts.orientation || 'portrait', unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 36;
  const org = db.data.org; const u = auth.user();
  // eslint-disable-next-line no-control-regex
  const pdfText = (v: unknown) => String(strip(v) ?? '').replace(/₹/g, 'Rs. ').replace(/[^\x00-\xFF–—‘’“”•…]/g, '');
  // header band
  doc.setFillColor(245, 163, 26); doc.rect(0, 0, W, 64, 'F');
  doc.setTextColor(43, 28, 0); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(pdfText(org.name), M, 28);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.text(pdfText(`${org.address}  ·  ${org.email}`), M, 45);
  doc.setFontSize(9); doc.text(pdfText(`Generated ${fmtDateTime(new Date().toISOString())} · ${u ? u.name : ''}`), W - M, 45, { align: 'right' });
  doc.setTextColor(26, 26, 24); doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(pdfText(opts.title), M, 92);
  let y = 92;
  if (opts.subtitle) { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(82, 81, 78); doc.text(pdfText(opts.subtitle), M, 108); y = 108; }
  y += 14;
  const sections: PdfSection<T>[] = opts.sections || [{ columns: opts.columns || [], rows: opts.rows || [] }];
  const tableStyle = {
    theme: 'grid' as const,
    styles: { fontSize: 8.5, cellPadding: 4, lineColor: [227, 226, 218] as [number, number, number], lineWidth: 0.5, textColor: [26, 26, 24] as [number, number, number] },
    headStyles: { fillColor: [240, 239, 234] as [number, number, number], textColor: [26, 26, 24] as [number, number, number], fontStyle: 'bold' as const },
    alternateRowStyles: { fillColor: [250, 250, 247] as [number, number, number] },
    margin: { left: M, right: M },
  };
  sections.forEach((s) => {
    if (y > H - 120) { doc.addPage(); y = M; }
    if (s.heading) { doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(163, 95, 0); doc.text(pdfText(s.heading), M, y + 6); y += 16; }
    if ('kpis' in s) {
      const n = s.kpis.length, gap = 8, bw = (W - 2 * M - gap * (n - 1)) / n;
      s.kpis.forEach((k, i) => {
        const x = M + i * (bw + gap);
        doc.setDrawColor(227, 226, 218); doc.setFillColor(250, 250, 247); doc.roundedRect(x, y, bw, 48, 4, 4, 'FD');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(82, 81, 78); doc.text(pdfText(k.label), x + 8, y + 16, { maxWidth: bw - 12 });
        doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(26, 26, 24); doc.text(pdfText(k.value), x + 8, y + 38);
      });
      y += 64;
    } else if ('image' in s) {
      const w = W - 2 * M, h = w * (s.ratio || 0.4);
      if (y + h > H - M) { doc.addPage(); y = M; }
      doc.addImage(s.image, /^data:image\/jpe?g/.test(s.image) ? 'JPEG' : 'PNG', M, y, w, h); y += h + 16;
    } else {
      autoTable(doc, { ...tableStyle, startY: y, head: [s.columns.map((c) => pdfText(c.label))], body: s.rows.map((r) => s.columns.map((c) => pdfText(cell(c, r)))) });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 22;
    }
  });
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(133, 131, 123);
    doc.text(pdfText(`${org.name} · Confidential — for internal use`), M, H - 18);
    doc.text(`Page ${i} of ${pages}`, W - M, H - 18, { align: 'right' });
  }
  doc.save(fileName(opts.filename || opts.title, 'pdf'));
  toast('PDF downloaded');
}

/** Parse .xlsx/.xls/.csv into an array of objects keyed by the header row. */
export async function readFile(file: File): Promise<Record<string, unknown>[]> {
  if (/\.csv$/i.test(file.name)) {
    const text = await file.text();
    const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
    const parse = (l: string) => {
      const out: string[] = []; let cur = '', q = false;
      for (let i = 0; i < l.length; i++) {
        const ch = l[i];
        if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
        else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
      }
      out.push(cur); return out;
    };
    const head = parse(lines[0]);
    return lines.slice(1).map((l) => { const v = parse(l); const o: Record<string, unknown> = {}; head.forEach((h, i) => (o[h] = v[i] ?? '')); return o; });
  }
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
  // our own exports have a 3-line title block — find the real header row
  const hi = aoa.findIndex((r) => r.filter((x) => String(x).trim()).length >= 2);
  const head = aoa[hi].map((h) => String(h));
  return aoa.slice(hi + 1).filter((r) => r.some((x) => String(x).trim())).map((r) => {
    const o: Record<string, unknown> = {};
    head.forEach((h, i) => (o[h] = r[i] instanceof Date ? (r[i] as Date).toISOString().slice(0, 10) : r[i]));
    return o;
  });
}
