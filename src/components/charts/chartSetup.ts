/* Chart.js setup — validated categorical palette from the CSS --series-N tokens. */
import { Chart, registerables, type ChartConfiguration, type ChartType, type Plugin } from 'chart.js';
import { db } from '@/store/db';
import { num } from '@/lib/util';

Chart.register(...registerables);

export const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const series = (i: number) => css(`--series-${i}`);
export const programColor = (pid: string) => series(db.program(pid)?.slot ?? 8);
export function alpha(hex: string, a: number) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** What a chart card's `build()` returns (legacy Charts.make config). */
export interface ChartSpec {
  type: 'bar' | 'line' | 'doughnut' | 'pie';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: { labels: string[]; datasets: any[] };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  options?: Record<string, any>;
  horizontal?: boolean;
  stacked?: boolean;
  hideLegend?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObj = Record<string, any>;
export function merge(a: AnyObj, b: AnyObj): AnyObj {
  for (const k in b) {
    if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]);
    else a[k] = b[k];
  }
  return a;
}

function baseOptions(type: string, horizontal?: boolean): AnyObj {
  const ink2 = css('--ink-2'), ink3 = css('--ink-3'), grid = css('--chart-grid'), axis = css('--chart-axis');
  const valueAxis = { beginAtZero: true, grid: { color: grid, drawTicks: false }, border: { display: false }, ticks: { color: ink3, padding: 8, font: { size: 11 }, callback: (v: unknown) => num(v) } };
  const catAxis = { grid: { display: false }, border: { color: axis }, ticks: { color: ink2, font: { size: 11.5 }, autoSkip: true, maxRotation: 0 } };
  const round = type === 'doughnut' || type === 'pie';
  return {
    responsive: true, maintainAspectRatio: false,
    interaction: type === 'line' ? { mode: 'index', intersect: false } : { mode: 'nearest', intersect: true },
    layout: { padding: { top: 4, right: 8 } },
    plugins: {
      legend: { position: 'top', align: 'start', labels: { color: ink2, boxWidth: 10, boxHeight: 10, useBorderRadius: true, borderRadius: 3, padding: 14, font: { size: 12 } } },
      tooltip: {
        backgroundColor: css('--surface'), titleColor: css('--ink'), bodyColor: css('--ink-2'), borderColor: css('--border-strong'), borderWidth: 1,
        padding: 10, cornerRadius: 8, boxPadding: 4, usePointStyle: true, titleFont: { weight: '600' },
        callbacks: { label: (ctx: AnyObj) => ` ${ctx.dataset.label ? ctx.dataset.label + ': ' : ''}${num(ctx.parsed?.[horizontal ? 'x' : 'y'] ?? ctx.parsed)}` },
      },
    },
    scales: round ? {} : horizontal ? { x: valueAxis, y: catAxis } : { x: catAxis, y: valueAxis },
    datasets: { bar: { maxBarThickness: 22, categoryPercentage: 0.72, barPercentage: 0.9 } },
    elements: {
      bar: { borderRadius: 4, borderSkipped: 'start' },
      line: { borderWidth: 2, tension: 0.35, cubicInterpolationMode: 'monotone' },
      point: { radius: 3, hoverRadius: 6, borderWidth: 2, backgroundColor: css('--surface') },
    },
    font: { family: css('--font') },
  };
}

/** Turn a ChartSpec into a themed Chart.js instance on the canvas. */
export function createChart(canvas: HTMLCanvasElement, spec: ChartSpec): Chart {
  Chart.defaults.font.family = css('--font');
  const cfg = { ...spec, data: { ...spec.data, datasets: spec.data.datasets.map((d) => ({ ...d })) } };
  const opts = merge(baseOptions(cfg.type, cfg.horizontal), cfg.options || {});
  if (cfg.horizontal) opts.indexAxis = 'y';
  if (cfg.stacked) { opts.scales.x.stacked = true; opts.scales.y.stacked = true; }
  if (cfg.hideLegend || (cfg.data.datasets.length < 2 && cfg.type !== 'doughnut')) opts.plugins.legend.display = false;
  cfg.data.datasets.forEach((d) => {
    if (cfg.type === 'bar' && cfg.stacked) { d.borderColor = css('--surface'); d.borderWidth = { top: 0, bottom: 0, left: cfg.horizontal ? 2 : 0, right: 0 }; d.borderSkipped = false; d.borderRadius = 3; }
    if (cfg.type === 'line') { d.pointBorderColor = d.borderColor; d.pointBackgroundColor = css('--surface'); }
  });
  // paint the card surface behind the plot so exported PNGs (PDF reports) aren't transparent
  const bg: Plugin = {
    id: 'surfaceFill',
    beforeDraw: (c) => { const x = c.ctx; x.save(); x.globalCompositeOperation = 'destination-over'; x.fillStyle = css('--surface'); x.fillRect(0, 0, c.width, c.height); x.restore(); },
  };
  return new Chart(canvas, { type: cfg.type as ChartType, data: cfg.data, options: opts, plugins: [bg] } as ChartConfiguration);
}

export type { Chart };
