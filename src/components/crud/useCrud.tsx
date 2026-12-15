/* ==========================================================================
   Generic CRUD page (port of legacy UI.crud) — list + filters + add/edit form
   + detail drawer + delete/bulk delete + import + Excel/CSV/PDF export.

     const crud = useCrud<School>({ module: 'schools', collection: 'schools', … });
     <PageHead title="…" actions={<CrudActions crud={crud} />} />
     <CrudStats crud={crud} />
     <CrudTable crud={crud} />

   URL support: ?id=XYZ opens that record's detail; keys listed in `urlFilters`
   (e.g. ?status=Submitted) become initial table filters.
   ========================================================================== */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { db, useDb } from '@/store/db';
import { auth, useAuth } from '@/store/auth';
import type { Collection, ModuleKey, RecordOf } from '@/types/models';
import { exportCsv, exportExcel, exportPdf, readFile, type ExportColumn } from '@/lib/export';
import { DataTable, useDataTable, type BulkAction, type Column, type DateFilterDef, type FilterDef, type RowAction, type SortState, type TableApi } from '@/components/ui/DataTable';
import { FormFields, useForm, type FieldDef, type FormValues } from '@/components/ui/Form';
import { Drawer, Modal, type ModalButton } from '@/components/ui/Modal';
import { confirm, openDialog } from '@/components/ui/dialogs';
import { toast } from '@/components/ui/toast';
import { Icon } from '@/components/ui/Icon';
import { Badge, KpiTiles, type Kpi } from '@/components/ui/display';
import { ExportButton } from '@/components/ui/ExportButton';

type Row = { id: string };

export interface ImportConfig<T> {
  columns: { key: string; label: string }[];
  sample?: Record<string, string>;
  /** map one parsed row (keyed by column key) to a record, or return an error */
  map: (obj: Record<string, string>) => { error?: string; record?: Partial<T> };
}

export interface CrudConfig<T extends Row> {
  module: ModuleKey;
  collection: Collection;
  entity: string;
  entityPlural?: string;
  /** label of the header "Add" button (default "Add <entity>") */
  addLabel?: string;
  idPrefix: string;
  idWidth?: number;
  columns: Column<T>[];
  fields: FieldDef[] | ((values: FormValues, existing?: T) => FieldDef[]);
  /** custom row source; default = program-scoped (or all when scoped:false) records of the collection */
  rows?: () => T[];
  scoped?: boolean;
  filters?: FilterDef<T>[];
  searchKeys?: string[] | ((r: T) => string);
  searchPlaceholder?: string;
  defaultSort?: SortState;
  pageSize?: number;
  dateFilter?: DateFilterDef<T>;
  urlFilters?: string[];
  exportColumns?: ExportColumn<T>[] | (() => ExportColumn<T>[]);
  pdfColumns?: ExportColumn<T>[];
  exportName?: string;
  pdfTitle?: string;
  titleOf?: (r: T) => string;
  formSize?: '' | 'sm' | 'lg';
  formSubtitle?: string;
  /** override the form's title / submit label from the current values (e.g. "Register AGP student") */
  formLabels?: (values: FormValues, isEdit: boolean) => { title: string; submit: string } | null;
  defaults?: () => FormValues;
  toForm?: (r: T) => FormValues;
  toRecord?: (values: FormValues, existing?: T) => Partial<T>;
  /** return a message (toast) or { key, msg } (field error) to block saving */
  validate?: (values: FormValues, existing?: T) => string | { key: string; msg: string } | null | undefined;
  canEdit?: (r: T) => boolean;
  /** true to allow, or a message explaining why not */
  canDelete?: (r: T) => true | string;
  detail?: (r: T) => ReactNode;
  /** extra drawer footer buttons (e.g. Verify); receive a close() for the drawer */
  detailButtons?: (r: T, close: () => void) => ModalButton[];
  /** KPI tiles; receives the table's filtered rows when a date filter exists, else all rows */
  stats?: (rows: T[]) => Kpi[];
  bulkActions?: BulkAction[];
  rowActionsExtra?: (r: T) => RowAction<T>[];
  import?: ImportConfig<T>;
  afterSave?: (rec: T) => void;
  noSaveAddAnother?: boolean;
}

export function useCrud<T extends Row>(c: CrudConfig<T>) {
  useDb();
  useAuth();
  const [params] = useSearchParams();
  const can = (a: 'view' | 'create' | 'edit' | 'delete' | 'export') => auth.can(c.module, a);
  const col = c.collection;
  const rowsFn = () => (c.rows ? c.rows() : (c.scoped ?? true) ? (db.all(col) as unknown as T[]).filter((r) => auth.inScope(r as { program?: unknown })) : (db.all(col) as unknown as T[]));
  const titleOf = (r: T) => (c.titleOf ? c.titleOf(r) : String((r as Record<string, unknown>).name ?? r.id));
  const plural = c.entityPlural || c.entity;

  const initialFilters: Record<string, string> = {};
  (c.urlFilters || []).forEach((k) => { const v = params.get(k); if (v) initialFilters[k] = v; });

  const rows = rowsFn();
  const table = useDataTable<T>({
    rows, columns: c.columns, filters: c.filters, searchKeys: c.searchKeys, dateFilter: c.dateFilter,
    defaultSort: c.defaultSort, pageSize: c.pageSize, initialFilters,
  });

  /* ---- export ---- */
  const exportCols = (): ExportColumn<T>[] =>
    c.exportColumns
      ? typeof c.exportColumns === 'function' ? c.exportColumns() : c.exportColumns
      : c.columns.filter((x) => x.export !== false).map((x) => ({ label: x.label, value: x.exportValue || x.value || ((r: T) => (r as Record<string, unknown>)[x.key]) }));
  const doExport = (kind: 'excel' | 'csv' | 'pdf') => {
    const list = table.filtered;
    if (!list.length) return toast('Nothing to export for the current filters.', 'info');
    const cols = kind === 'pdf' && c.pdfColumns ? c.pdfColumns : exportCols();
    const name = c.exportName || plural;
    if (kind === 'excel') exportExcel(name, [{ name, columns: cols, rows: list }]);
    else if (kind === 'csv') exportCsv(name, cols, list);
    else exportPdf({ title: c.pdfTitle || name, subtitle: `${list.length} records`, columns: cols, rows: list, orientation: cols.length > 6 ? 'landscape' : 'portrait', filename: name });
    db.log('Exported', c.module, '—', `${name} (${kind.toUpperCase()}, ${list.length} rows)`);
  };

  /* ---- form / detail / delete ---- */
  /** Edit `existing`, or add a new record starting from defaults() merged with `preset`. */
  const openForm = (existing?: T, preset?: FormValues) => {
    openDialog((close) => <CrudForm cfg={c} existing={existing} preset={preset} close={close} onSaved={(again) => { if (again) openForm(undefined, preset); }} />);
  };

  const del = async (row: T) => {
    const block = c.canDelete ? c.canDelete(row) : true;
    if (block !== true) return toast(block || 'This record cannot be deleted.', 'error');
    const ok = await confirm({ title: `Delete ${c.entity.toLowerCase()}?`, message: <><strong>{titleOf(row)}</strong> ({row.id}) will be removed permanently. This action cannot be undone.</> });
    if (!ok) return;
    db.remove(col, row.id, titleOf(row));
    toast(`${c.entity} deleted`);
  };

  const bulkDelete = async (ids: string[]) => {
    const blocked = ids.map((id) => db.get(col, id) as unknown as T).filter((r) => r && c.canDelete && c.canDelete(r) !== true);
    if (blocked.length) return toast(`${blocked.length} selected record(s) cannot be deleted.`, 'error');
    const ok = await confirm({ title: `Delete ${ids.length} records?`, message: `The selected ${plural.toLowerCase()} will be removed permanently.` });
    if (!ok) return;
    db.remove(col, ids);
    table.clearSel();
    toast(`${ids.length} records deleted`);
  };

  const openDetail = (row: T) => {
    openDialog((close) => {
      const btns: ModalButton[] = [];
      if (can('delete')) btns.push({ label: 'Delete', cls: 'btn-ghost', left: true, icon: 'trash', onClick: () => { close(); del(row); } });
      if (c.detailButtons) btns.push(...c.detailButtons(row, close));
      btns.push({ label: 'Close' });
      if (can('edit') && (!c.canEdit || c.canEdit(row))) btns.push({ label: 'Edit', cls: 'btn-primary', icon: 'edit', onClick: () => { close(); openForm((db.get(col, row.id) as unknown as T) || row); } });
      return (
        <Drawer title={titleOf(row)} subtitle={`${c.entity} · ${row.id}`} onClose={close} buttons={btns}>
          {c.detail ? c.detail(row) : (
            <dl className="dl">
              {c.columns.map((x) => (
                <FragmentDl key={x.key} label={x.label}>{x.render ? x.render(row) : String((row as Record<string, unknown>)[x.key] ?? '—')}</FragmentDl>
              ))}
            </dl>
          )}
        </Drawer>
      );
    });
  };

  const openImport = () => { if (c.import) openDialog((close) => <ImportDialog cfg={c} close={close} />); };

  // on mount: ?id=… opens that record; ?new=1 opens the add form (pre-filled from urlFilters, e.g. ?program=AGP)
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const id = params.get('id');
    // only records this page lists (respects the user's program scope)
    if (id) { const r = rowsFn().find((x) => x.id === id); if (r) openDetail(r); }
    else if (params.get('new') && can('create')) {
      openForm(undefined, initialFilters);
      // forget ?new=1 so a reload / back doesn't open the form again (no router navigation → page isn't remounted)
      const u = new URL(window.location.href);
      u.searchParams.delete('new');
      window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rowActions = (r: T): RowAction<T>[] => {
    const a: RowAction<T>[] = [{ icon: 'eye', title: 'View details', onClick: openDetail }];
    if (c.rowActionsExtra) a.push(...c.rowActionsExtra(r));
    if (can('edit') && (!c.canEdit || c.canEdit(r))) a.push({ icon: 'edit', title: 'Edit', onClick: (row) => openForm(row) });
    if (can('delete')) a.push({ icon: 'trash', title: 'Delete', danger: true, onClick: (row) => del(row) });
    return a;
  };
  const bulkActions: BulkAction[] = [
    ...(c.bulkActions || []),
    ...(can('delete') ? [{ label: 'Delete selected', icon: 'trash' as const, danger: true, onClick: bulkDelete }] : []),
  ];

  const stats = c.stats ? c.stats(c.dateFilter ? table.filtered : rows) : [];

  return {
    config: c, table: table as TableApi<T>, rows, stats, can,
    openForm, openDetail, openImport, del, doExport, rowActions, bulkActions,
    selectable: can('delete') || !!(c.bulkActions && c.bulkActions.length),
  };
}
export type CrudApi<T extends Row> = ReturnType<typeof useCrud<T>>;

function FragmentDl({ label, children }: { label: string; children: ReactNode }) {
  return <><dt>{label}</dt><dd>{children}</dd></>;
}

/** Header buttons: Import / Export / Add. */
export function CrudActions<T extends Row>({ crud, children }: { crud: CrudApi<T>; children?: ReactNode }) {
  const c = crud.config;
  return (
    <>
      {children}
      {c.import && crud.can('create') && <button className="btn" onClick={crud.openImport}><Icon name="upload" />Import</button>}
      {crud.can('export') && <ExportButton onExcel={() => crud.doExport('excel')} onCsv={() => crud.doExport('csv')} onPdf={() => crud.doExport('pdf')} />}
      {crud.can('create') && <button className="btn btn-primary" onClick={() => crud.openForm()}><Icon name="plus" />{c.addLabel || `Add ${c.entity}`}</button>}
    </>
  );
}

export function CrudStats<T extends Row>({ crud, className = 'kpis' }: { crud: CrudApi<T>; className?: string }) {
  if (!crud.stats.length) return null;
  return <div className={className}><KpiTiles items={crud.stats} /></div>;
}

export function CrudTable<T extends Row>({ crud, className = 'card', onRowClick }: { crud: CrudApi<T>; className?: string; onRowClick?: (r: T) => void }) {
  const c = crud.config;
  const plural = (c.entityPlural || c.entity).toLowerCase();
  return (
    <div className={className}>
      <DataTable
        table={crud.table}
        selectable={crud.selectable}
        bulkActions={crud.bulkActions}
        rowActions={crud.rowActions}
        onRowClick={onRowClick ?? crud.openDetail}
        empty={`No ${plural} found`}
        searchPlaceholder={c.searchPlaceholder || `Search ${plural}…`}
      />
    </div>
  );
}

/* ---------- add / edit form ---------- */
function CrudForm<T extends Row>({ cfg: c, existing, preset, close, onSaved }: { cfg: CrudConfig<T>; existing?: T; preset?: FormValues; close: () => void; onSaved: (again: boolean) => void }) {
  const isEdit = !!existing;
  const [initial] = useState<FormValues>(() => (isEdit ? (c.toForm ? c.toForm(existing!) : { ...existing }) : { ...(c.defaults ? c.defaults() : {}), ...(preset || {}) }));
  const form = useForm((v) => (typeof c.fields === 'function' ? c.fields(v, existing) : c.fields), initial);
  const titleOf = (r: Partial<T>) => (c.titleOf ? c.titleOf(r as T) : String((r as Record<string, unknown>).name ?? ''));

  const save = (again: boolean) => {
    if (!form.validate()) return;
    const vals = form.values;
    const err = c.validate ? c.validate(vals, existing) : null;
    if (err) { if (typeof err === 'object') form.setError(err.key, err.msg); else toast(err, 'error'); return; }
    const rec = (c.toRecord ? c.toRecord({ ...vals }, existing) : { ...vals }) as Partial<T> & Row;
    const title = titleOf({ ...existing, ...rec });
    if (isEdit) {
      db.update(c.collection, existing!.id, rec as never, title);
      toast(`${c.entity} updated`);
    } else {
      rec.id = db.nextId(c.collection, c.idPrefix, c.idWidth ?? 4);
      db.insert(c.collection, rec as unknown as RecordOf<Collection>, title);
      toast(`${c.entity} created`);
    }
    close();
    c.afterSave?.((db.get(c.collection, rec.id ?? existing?.id) as unknown as T) || (rec as T));
    onSaved(again);
  };

  const labels = c.formLabels ? c.formLabels(form.values, isEdit) : null;
  const buttons: ModalButton[] = [
    { label: 'Cancel' },
    ...(!isEdit && !c.noSaveAddAnother ? [{ label: 'Save & add another', onClick: () => save(true) }] : []),
    { label: labels?.submit ?? (isEdit ? 'Save changes' : `Create ${c.entity}`), cls: 'btn-primary', icon: 'check', onClick: () => save(false) },
  ];
  return (
    <Modal
      title={labels?.title ?? `${isEdit ? 'Edit' : 'Add'} ${c.entity}`}
      subtitle={isEdit ? `${existing!.id} · ${titleOf(existing!)}` : c.formSubtitle || 'Fields marked * are required.'}
      size={c.formSize || ''}
      onClose={close}
      buttons={buttons}
    >
      <FormFields form={form} />
    </Modal>
  );
}

/* ---------- import ---------- */
function ImportDialog<T extends Row>({ cfg: c, close }: { cfg: CrudConfig<T>; close: () => void }) {
  const imp = c.import!;
  const plural = c.entityPlural || c.entity;
  const [over, setOver] = useState(false);
  const [parsed, setParsed] = useState<Partial<T>[]>([]);
  const [result, setResult] = useState<ReactNode>(null);

  const handle = async (file: File) => {
    try {
      const raw = await readFile(file);
      const errors: string[] = []; const ok: Partial<T>[] = [];
      raw.forEach((r, i) => {
        const obj: Record<string, string> = {};
        imp.columns.forEach((t) => { const k = Object.keys(r).find((h) => h.trim().toLowerCase() === t.label.toLowerCase()); obj[t.key] = k ? String(r[k]).trim() : ''; });
        const res = imp.map(obj);
        if (res.error) errors.push(`Row ${i + 2}: ${res.error}`); else if (res.record) ok.push(res.record);
      });
      setParsed(ok);
      setResult(
        <div className="card" style={{ padding: '12px 14px' }}>
          <strong>{file.name}</strong>
          <div style={{ marginTop: 6 }}>
            <Badge tone="good">{ok.length} ready to import</Badge>{' '}
            {errors.length > 0 && <Badge tone="bad">{errors.length} with errors</Badge>}
          </div>
          {errors.length > 0 && (
            <ul className="muted" style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12.5, maxHeight: 120, overflow: 'auto' }}>
              {errors.slice(0, 20).map((e) => <li key={e}>{e}</li>)}
            </ul>
          )}
        </div>,
      );
    } catch (e) {
      setParsed([]);
      setResult(<Badge tone="bad">Could not read file: {(e as Error).message}</Badge>);
    }
  };

  const doImport = () => {
    if (!parsed.length) return toast('Choose a file with at least one valid row.', 'error');
    const list = db.data[c.collection] as unknown as Row[];
    parsed.forEach((rec) => { const r = rec as Partial<T> & Row; r.id = db.nextId(c.collection, c.idPrefix, c.idWidth ?? 4); list.unshift(r); });
    db.log('Imported', c.module, '—', `${parsed.length} ${plural}`);
    close();
    toast(`${parsed.length} records imported`);
  };

  return (
    <Modal
      title={`Import ${plural}`}
      onClose={close}
      buttons={[
        { label: 'Download template', cls: 'btn-ghost', left: true, icon: 'download', onClick: () => exportExcel(`${plural} import template`, [{ name: 'Template', columns: imp.columns.map((t) => ({ label: t.label, value: () => '' })), rows: [imp.sample || {}] }]) },
        { label: 'Cancel' },
        { label: 'Import records', cls: 'btn-primary', icon: 'check', onClick: doImport },
      ]}
    >
      <div>
        <p className="secondary" style={{ marginBottom: 14 }}>Upload an Excel (.xlsx) or CSV file whose first row contains these headers. Rows are validated before import.</p>
        <div className="chips" style={{ marginBottom: 14 }}>{imp.columns.map((t) => <span key={t.key} className="chip">{t.label}</span>)}</div>
        <label
          className={`dropzone ${over ? 'over' : ''}`} style={{ display: 'block' }}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragEnter={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) handle(f); }}
        >
          <Icon name="upload" />
          <div><strong>Choose a file</strong> or drag it here</div>
          <div className="muted" style={{ fontSize: 12 }}>.xlsx, .xls or .csv</div>
          <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) handle(f); }} />
        </label>
        <div className="imp-result" style={{ marginTop: 14 }}>{result}</div>
      </div>
    </Modal>
  );
}
