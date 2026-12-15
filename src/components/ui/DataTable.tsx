/* DataTable — search, filters, date range, sort, paging and row selection.
     const table = useDataTable({ rows, columns, filters, dateFilter, defaultSort });
     <DataTable table={table} onRowClick={…} rowActions={…} bulkActions={…} />
   The hook owns the state, so pages can read table.filtered (e.g. for stats or export)
   and drive it (table.setFilter('block', 'Narela')). */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { rangeContains, resolveRange, type PresetId, type RangeSelection } from '@/lib/dateRange';
import { num } from '@/lib/util';
import { DateRangePicker } from './DateRangePicker';
import { optList, type OptionsDef } from './Form';
import { Icon, type IconName } from './Icon';

export interface Column<T> {
  key: string;
  label: string;
  /** value used for sort / search / export (defaults to row[key]) */
  value?: (r: T) => unknown;
  /** cell content (defaults to the value as text) */
  render?: (r: T) => ReactNode;
  align?: 'num';
  sortable?: boolean;
  width?: string;
  className?: string;
  /** set false to leave out of the default export columns */
  export?: boolean;
  exportValue?: (r: T) => unknown;
}

export interface FilterDef<T> {
  key: string;
  label: string;
  options: OptionsDef;
  match?: (r: T, value: string) => boolean;
}

export interface DateFilterDef<T> {
  /** record field holding the date … */
  key?: string;
  /** … or a function returning it */
  value?: (r: T) => string | null | undefined;
  label: string;
  preset?: PresetId;
}

export interface RowAction<T> { icon: IconName; title: string; danger?: boolean; onClick: (r: T) => void }
export interface BulkAction { label: string; icon?: IconName; danger?: boolean; onClick: (ids: string[]) => void }
export interface SortState { key: string; dir: 'asc' | 'desc' }

export interface DataTableOptions<T> {
  rows: T[];
  columns: Column<T>[];
  filters?: FilterDef<T>[];
  searchKeys?: string[] | ((r: T) => string);
  dateFilter?: DateFilterDef<T>;
  defaultSort?: SortState | null;
  pageSize?: number;
  initialFilters?: Record<string, string>;
}

const rec = (r: unknown) => r as Record<string, unknown>;
export const colValue = <T,>(c: Column<T>, r: T): unknown => (c.value ? c.value(r) : rec(r)[c.key]);

export function useDataTable<T extends { id: string }>(o: DataTableOptions<T>) {
  const [q, setQ] = useState('');
  const [f, setF] = useState<Record<string, string>>(() => ({ ...(o.initialFilters || {}) }));
  const [sort, setSort] = useState<SortState | null>(o.defaultSort || null);
  const [page, setPage] = useState(1);
  const [size, setSizeState] = useState(o.pageSize || 10);
  const [sel, setSel] = useState<Set<string>>(() => new Set());
  const [drSel, setDrSel] = useState<RangeSelection | null>(o.dateFilter ? { preset: o.dateFilter.preset || 'all' } : null);
  const dr = useMemo(() => (drSel ? resolveRange(drSel) : null), [drSel]);

  const { rows, columns, filters = [], searchKeys, dateFilter } = o;
  // computed every render: rows may be the same array mutated in place by the db
  const filtered = (() => {
    let out = rows.slice();
    if (dateFilter && dr && (dr.from || dr.to)) {
      out = out.filter((r) => rangeContains(dr, dateFilter.value ? dateFilter.value(r) : (rec(r)[dateFilter.key || 'date'] as string)));
    }
    Object.entries(f).forEach(([k, v]) => {
      const def = filters.find((x) => x.key === k);
      out = out.filter((r) => (def?.match ? def.match(r, v) : String(rec(r)[k]) === v));
    });
    if (q) {
      out = out.filter((r) => {
        const hay = searchKeys
          ? typeof searchKeys === 'function' ? searchKeys(r) : searchKeys.map((k) => rec(r)[k]).join(' ')
          : columns.map((c) => colValue(c, r)).join(' ');
        return String(hay).toLowerCase().includes(q);
      });
    }
    if (sort) {
      const c = columns.find((x) => x.key === sort.key);
      if (c) out.sort((a, b) => {
        const va = colValue(c, a), vb = colValue(c, b);
        const n = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va ?? '').localeCompare(String(vb ?? ''), undefined, { numeric: true });
        return sort.dir === 'asc' ? n : -n;
      });
    }
    return out;
  })();

  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const curPage = Math.min(page, pages);
  const pageRows = filtered.slice((curPage - 1) * size, curPage * size);

  // drop selections that are no longer visible
  useEffect(() => {
    const ids = new Set(filtered.map((r) => r.id));
    setSel((s) => { const n = new Set([...s].filter((id) => ids.has(id))); return n.size === s.size ? s : n; });
  }, [filtered]);

  const hasFilters = !!(q || Object.keys(f).length || (drSel && drSel.preset !== 'all'));
  return {
    options: o,
    q, f, sort, page: curPage, pages, size, sel, drSel, dr,
    filtered, pageRows, hasFilters,
    setQuery: (v: string) => { setQ(v.trim().toLowerCase()); setPage(1); },
    setFilter: (key: string, val: string | null | undefined) => {
      setF((cur) => { const n = { ...cur }; if (val) n[key] = val; else delete n[key]; return n; });
      setPage(1);
    },
    setDateRange: (s: RangeSelection) => { setDrSel(s); setPage(1); },
    toggleSort: (key: string) => setSort((s) => (s && s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' })),
    setPage,
    setSize: (n: number) => { setSizeState(n); setPage(1); },
    toggleSel: (id: string, on: boolean) => setSel((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; }),
    setSelMany: (ids: string[], on: boolean) => setSel((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; }),
    clearSel: () => setSel(new Set()),
    clearAll: () => { setQ(''); setF({}); if (drSel) setDrSel({ preset: 'all' }); setPage(1); },
  };
}
export type TableApi<T extends { id: string }> = ReturnType<typeof useDataTable<T>>;

export interface DataTableProps<T extends { id: string }> {
  table: TableApi<T>;
  selectable?: boolean;
  rowActions?: (r: T) => RowAction<T>[];
  bulkActions?: BulkAction[];
  onRowClick?: (r: T) => void;
  empty?: string;
  searchPlaceholder?: string;
  /** extra toolbar content (rendered after the filters) */
  toolbarExtra?: ReactNode;
}

export function DataTable<T extends { id: string }>({ table, selectable, rowActions, bulkActions = [], onRowClick, empty = 'No records found', searchPlaceholder = 'Search…', toolbarExtra }: DataTableProps<T>) {
  const { options: o, sel, sort, pageRows, filtered, page, pages, size } = table;
  const [qInput, setQInput] = useState('');
  useEffect(() => {
    const t = setTimeout(() => table.setQuery(qInput), 150);
    return () => clearTimeout(t);
  }, [qInput]); // eslint-disable-line react-hooks/exhaustive-deps


  const allSel = pageRows.length > 0 && pageRows.every((r) => sel.has(r.id));
  const colspan = o.columns.length + (selectable ? 1 : 0) + (rowActions ? 1 : 0);
  const from = filtered.length ? (page - 1) * size + 1 : 0, to = Math.min(page * size, filtered.length);
  const range: Array<number | '…'> = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) range.push(p);
    else if (range[range.length - 1] !== '…') range.push('…');
  }

  return (
    <div className="dt">
      <div className="dt-toolbar">
        <div className="dt-search">
          <Icon name="search" />
          <input className="input" type="search" placeholder={searchPlaceholder} aria-label="Search" value={qInput} onChange={(e) => setQInput(e.target.value)} />
        </div>
        {o.dateFilter && table.drSel && (
          <span className="dt-date"><DateRangePicker value={table.drSel} label={o.dateFilter.label} onChange={table.setDateRange} /></span>
        )}
        {(o.filters || []).map((fd) => (
          <select key={fd.key} className="select" aria-label={fd.label} value={table.f[fd.key] || ''} onChange={(e) => table.setFilter(fd.key, e.target.value)}>
            <option value="">{fd.label}: All</option>
            {optList(fd.options).map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
          </select>
        ))}
        {toolbarExtra}
        {table.hasFilters && (
          <button className="btn btn-ghost btn-sm dt-clear" onClick={() => { setQInput(''); table.clearAll(); }}><Icon name="x" />Clear</button>
        )}
        <span className="dt-count">{num(filtered.length)} record{filtered.length === 1 ? '' : 's'}</span>
      </div>

      <div className={`dt-bulk ${selectable && sel.size > 0 ? 'show' : ''}`}>
        <span className="dt-selcount">{sel.size} selected</span>
        <span className="dt-bulk-actions" style={{ display: 'flex', gap: 6 }}>
          {bulkActions.map((b, i) => (
            <button key={i} className={`btn btn-sm ${b.danger ? 'btn-danger' : ''}`} onClick={() => b.onClick([...sel])}>
              {b.icon && <Icon name={b.icon} />}{b.label}
            </button>
          ))}
        </span>
        <button className="btn btn-ghost btn-sm dt-unselect" style={{ marginLeft: 'auto' }} onClick={table.clearSel}>Clear selection</button>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {selectable && (
                <th className="check-col">
                  <input type="checkbox" aria-label="Select all" checked={allSel} onChange={(e) => table.setSelMany(pageRows.map((r) => r.id), e.target.checked)} />
                </th>
              )}
              {o.columns.map((c) => {
                const sortable = c.sortable !== false;
                const sorted = sort?.key === c.key;
                return (
                  <th key={c.key} className={`${c.align === 'num' ? 'num' : ''} ${sortable ? 'sortable' : ''} ${sorted ? 'sorted' : ''}`}
                    style={c.width ? { width: c.width } : undefined} onClick={sortable ? () => table.toggleSort(c.key) : undefined}>
                    {c.label}
                    {sortable && <span className="sort-ind">{sorted ? (sort!.dir === 'asc' ? '▲' : '▼') : '↕'}</span>}
                  </th>
                );
              })}
              {rowActions && <th className="actions"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody>
            {!pageRows.length ? (
              <tr>
                <td colSpan={colspan}>
                  <div className="empty"><Icon name="search" /><strong>{empty}</strong>{table.hasFilters ? 'Try changing the search, date range or filters.' : ''}</div>
                </td>
              </tr>
            ) : pageRows.map((r) => (
              <tr key={r.id} className={`${onRowClick ? 'clickable' : ''} ${sel.has(r.id) ? 'selected' : ''}`}
                onClick={(e) => { if ((e.target as HTMLElement).closest('a,button,input,.check-col')) return; onRowClick?.(r); }}>
                {selectable && (
                  <td className="check-col" onClick={(e) => { if (e.target === e.currentTarget) table.toggleSel(r.id, !sel.has(r.id)); }}>
                    <input type="checkbox" aria-label="Select row" checked={sel.has(r.id)} onChange={(e) => table.toggleSel(r.id, e.target.checked)} />
                  </td>
                )}
                {o.columns.map((c) => (
                  <td key={c.key} className={`${c.align === 'num' ? 'num' : ''} ${c.className || ''}`}>
                    {c.render ? c.render(r) : String(colValue(c, r) ?? '—')}
                  </td>
                ))}
                {rowActions && (
                  <td className="actions">
                    <div className="row-actions">
                      {rowActions(r).map((a, i) => (
                        <button key={i} className={`btn btn-ghost btn-icon btn-sm ${a.danger ? 'danger' : ''}`} title={a.title} aria-label={a.title}
                          onClick={(e) => { e.stopPropagation(); a.onClick(r); }}>
                          <Icon name={a.icon} />
                        </button>
                      ))}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="dt-foot">
        <div className="dt-size">
          Rows per page
          <select className="select input-sm" style={{ width: 'auto', display: 'inline-block', marginLeft: 6 }} value={size} onChange={(e) => table.setSize(+e.target.value)}>
            {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="pager">
          <span style={{ marginRight: 8 }}>{from}–{to} of {num(filtered.length)}</span>
          <button disabled={page === 1} aria-label="Previous page" onClick={() => table.setPage(page - 1)}>‹</button>
          {range.map((p, i) => p === '…'
            ? <span key={`e${i}`} style={{ padding: '0 4px' }}>…</span>
            : <button key={p} className={p === page ? 'active' : ''} onClick={() => table.setPage(p)}>{p}</button>)}
          <button disabled={page === pages} aria-label="Next page" onClick={() => table.setPage(page + 1)}>›</button>
        </div>
      </div>
    </div>
  );
}
