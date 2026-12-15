/* ChartCard — titled card with a Chart | Table toggle (values are never colour-only) and a
   full-screen pop-out with the complete data table and PNG / Excel / CSV downloads.
   Re-renders the chart when its data or the theme changes. */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from 'react';
import { useTheme } from '@/store/theme';
import { auth } from '@/store/auth';
import { num, sum } from '@/lib/util';
import { exportCsv, exportExcel } from '@/lib/export';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { openDialog } from '@/components/ui/dialogs';
import { createChart, merge, type Chart, type ChartSpec } from './chartSetup';

export interface TableColumn { key: string; label: string; num?: boolean; noTotal?: boolean }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ChartTable { columns: TableColumn[]; rows: Record<string, any>[] }

export interface ChartCardProps {
  title: string;
  sub?: ReactNode;
  /** chart-box height modifier from common.css */
  height?: '' | 'tall' | 'short';
  build: () => ChartSpec;
  table: () => ChartTable;
  /** permission module checked for Excel/CSV downloads in the pop-out */
  module?: string;
  className?: string;
}

export interface ChartCardHandle {
  /** JPEG data URL of the chart (for PDF reports) */
  image: () => string | null;
  /** height / width of the canvas */
  ratio: () => number;
  table: () => ChartTable;
  popout: () => void;
}

/** Create a Chart.js instance on a canvas; rebuilt when the spec's data or theme changes. */
export function useChart(spec: ChartSpec) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  const themeId = useTheme();
  const specRef = useRef(spec);
  specRef.current = spec;
  const key = JSON.stringify({ t: spec.type, h: spec.horizontal, s: spec.stacked, l: spec.hideLegend, d: spec.data });
  useEffect(() => {
    if (!canvasRef.current) return;
    chartRef.current = createChart(canvasRef.current, specRef.current);
    return () => { chartRef.current?.destroy(); chartRef.current = null; };
  }, [key, themeId]);
  return { canvasRef, chartRef };
}

export function DataTableView({ t }: { t: ChartTable }) {
  return (
    <table className="table compact">
      <thead><tr>{t.columns.map((c) => <th key={c.key} className={c.num ? 'num' : ''}>{c.label}</th>)}</tr></thead>
      <tbody>
        {t.rows.map((r, i) => (
          <tr key={i}>{t.columns.map((c) => <td key={c.key} className={c.num ? 'num' : ''}>{c.num ? num(r[c.key]) : String(r[c.key] ?? '')}</td>)}</tr>
        ))}
      </tbody>
      {t.rows.length > 1 && t.columns.some((c) => c.num) && (
        <tfoot>
          <tr>{t.columns.map((c, i) => <td key={c.key} className={c.num ? 'num' : ''}>{i === 0 ? 'Total' : c.num && !c.noTotal ? num(sum(t.rows, (r) => r[c.key])) : ''}</td>)}</tr>
        </tfoot>
      )}
    </table>
  );
}

function ChartPopout({ title, sub, build, table, module, onClose }: ChartCardProps & { onClose: () => void }) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const base = build();
  const spec: ChartSpec = {
    ...base,
    options: merge(merge({}, base.options || {}), {
      plugins: { legend: { labels: { font: { size: 13 } } } },
      scales: base.type === 'doughnut' ? {} : { x: { ticks: { autoSkip: true, font: { size: 12 } } } },
    }),
  };
  const { canvasRef, chartRef } = useChart(spec);
  const t = table();
  const subText = typeof sub === 'string' ? sub : '';
  const canExport = auth.can(module || 'dashboard', 'export') || auth.can('reports', 'export');
  const cols = t.columns.map((c) => ({ label: c.label, value: (r: Record<string, unknown>) => r[c.key] }));
  return (
    <Modal
      title={title} subtitle={sub} size="full" onClose={onClose}
      buttons={[
        { label: 'Download PNG', cls: 'btn-ghost', left: true, icon: 'image', onClick: () => {
          if (!chartRef.current) return;
          const a = document.createElement('a');
          a.href = chartRef.current.toBase64Image('image/png', 1);
          a.download = `${title.replace(/[^\w]+/g, '_')}.png`;
          a.click();
        } },
        ...(canExport ? [
          { label: 'Excel', cls: 'btn-ghost', icon: 'excel' as const, onClick: () => exportExcel(title, [{ name: title.slice(0, 31), title: `${title}${subText ? ' — ' + subText : ''}`, columns: cols, rows: t.rows }]) },
          { label: 'CSV', cls: 'btn-ghost', icon: 'table' as const, onClick: () => exportCsv(title, cols, t.rows) },
        ] : []),
        { label: 'Close', cls: 'btn-primary' },
      ]}
    >
      <div className="pop-wrap">
        <div className="pop-bar">
          <div className="seg" role="tablist" aria-label="View">
            <button className={view === 'chart' ? 'active' : ''} role="tab" onClick={() => setView('chart')}>Chart</button>
            <button className={view === 'table' ? 'active' : ''} role="tab" onClick={() => setView('table')}>Table</button>
          </div>
          <span className="muted pop-count">{t.rows.length} row{t.rows.length === 1 ? '' : 's'}</span>
        </div>
        <div className={`pop-chart ${view === 'table' ? 'hidden' : ''}`}><canvas ref={canvasRef} role="img" aria-label={title} /></div>
        <div className={`pop-table ${view === 'chart' ? 'hidden' : ''}`}><DataTableView t={t} /></div>
      </div>
    </Modal>
  );
}

export function openChartPopout(props: ChartCardProps) {
  openDialog((close) => <ChartPopout {...props} onClose={close} />);
}

export const ChartCard = forwardRef<ChartCardHandle, ChartCardProps>(function ChartCard(props, ref) {
  const { title, sub, height = '', build, table, className = '' } = props;
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const { canvasRef, chartRef } = useChart(build());

  useImperativeHandle(ref, () => ({
    image: () => chartRef.current?.toBase64Image('image/jpeg', 0.92) ?? null,
    ratio: () => (canvasRef.current ? canvasRef.current.height / canvasRef.current.width : 0.4),
    table,
    popout: () => openChartPopout(props),
  }));

  return (
    <div className={`card ${className}`}>
      <div className="card-head">
        <div>
          <h2>{title}</h2>
          {sub ? <div className="sub">{sub}</div> : null}
        </div>
        <div className="card-tools no-print">
          <div className="seg" role="tablist" aria-label="View">
            <button className={view === 'chart' ? 'active' : ''} role="tab" onClick={() => setView('chart')}>Chart</button>
            <button className={view === 'table' ? 'active' : ''} role="tab" onClick={() => setView('table')}>Table</button>
          </div>
          <button className="btn btn-ghost btn-icon btn-sm pop-btn" title="Open full screen" aria-label={`Open ${title} full screen`} onClick={() => openChartPopout(props)}>
            <Icon name="expand" />
          </button>
        </div>
      </div>
      <div className="card-body">
        <div className={`chart-box ${height} ${view === 'table' ? 'hidden' : ''}`}><canvas ref={canvasRef} role="img" aria-label={title} /></div>
        {view === 'table' && <div className="chart-table"><DataTableView t={table()} /></div>}
      </div>
    </div>
  );
});
