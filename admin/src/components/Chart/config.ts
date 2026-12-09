/**
 * The chart.js configuration of a line or pie chart. Only what these two charts use is registered, so the bundle
 * leaves the rest of chart.js out.
 */
import type { ChartConfiguration, ChartDataset, TooltipItem } from 'chart.js';

import {
  ArcElement,
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  LogarithmicScale,
  PieController,
  PointElement,
  Tooltip,
} from 'chart.js';

import type { ChartData, LineChartData, PieChartData } from 'src/utils/chartData';

// no Legend plugin: the legend is HTML under the canvas, so it wraps on a phone and works with the keyboard
Chart.register(
  ArcElement,
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  LogarithmicScale,
  PieController,
  PointElement,
  Tooltip,
);

// the system sans of Mantine, and recessive inks for ticks, grid and axes
Chart.defaults.font.family =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji"';
Chart.defaults.color = '#666666';
Chart.defaults.borderColor = '#e7e7e7';

/** Categorical hues in a fixed order, checked for color-vision deficiencies as adjacent pairs. */
const CATEGORICAL = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'] as const;
/** Past the 8 hues, the next series reuse them with a dash: the hue is never generated. */
const DASHES = [[], [6, 4], [2, 3], [10, 3, 2, 3]] as const;
/** One blue ramp, light to dark, for ordered series: the lightest step still stands out from white. */
const ORDINAL = ['#84b9f3', '#519ced', '#2370cd', '#1757ac', '#0e3d7e'] as const;
const OTHER_COLOR = '#a3a3a3';
const SURFACE = '#ffffff';

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const dollar = new Intl.NumberFormat('en', { currency: 'USD', maximumFractionDigits: 4, style: 'currency' });

/** The color and dash of the series at this position. */
function seriesStyle(index: number, ordinal: boolean): { color: string; dash: number[] } {
  if (ordinal) return { color: ORDINAL[Math.min(index, ORDINAL.length - 1)] ?? ORDINAL[0], dash: [] };
  const color = CATEGORICAL[index % CATEGORICAL.length] ?? CATEGORICAL[0];
  const dash = DASHES[Math.floor(index / CATEGORICAL.length) % DASHES.length] ?? [];
  return { color, dash: [...dash] };
}

/** The style of a line or a slice, shared by the canvas and the legend. */
export function markStyle(chart: ChartData, index: number): { color: string; dash: number[] } {
  if (chart.type === 'pie') {
    const isOther = chart.lastIsOther && index === chart.data.length - 1;
    return isOther ? { color: OTHER_COLOR, dash: [] } : seriesStyle(index, false);
  }
  const style = seriesStyle(index, chart.ordinal ?? false);
  // a series on the right axis is dashed, so it reads apart from the left-axis ones
  return chart.datasets[index]?.rightAxis ? { ...style, dash: [6, 4] } : style;
}

/** On a logarithmic axis, labels only 1, 3, 10, 30… so that the ticks never overlap. */
function logTick(value: number | string): string | undefined {
  const tick = Number(value);
  return /^[13]0*$/.test(String(tick)) ? number.format(tick) : undefined;
}

function lineDatasets(chart: LineChartData): ChartDataset<'line'>[] {
  return chart.datasets.map((series, index) => {
    const { color, dash } = markStyle(chart, index);
    return {
      backgroundColor: color,
      borderColor: color,
      borderDash: dash,
      borderWidth: 2,
      data: [...series.data],
      label: series.label,
      pointHitRadius: 12,
      pointHoverRadius: 4,
      pointRadius: 0,
      yAxisID: series.rightAxis ? 'right' : 'y',
    };
  });
}

function lineConfig(chart: LineChartData): ChartConfiguration<'line'> {
  const formatRight = (value: number) =>
    chart.rightAxis?.unit === 'dollar' ? dollar.format(value) : number.format(value);
  const title = (text: string | undefined) => ({ display: text !== undefined, text: text ?? '' });
  return {
    data: { datasets: lineDatasets(chart), labels: [...chart.labels] },
    options: {
      animation: false,
      interaction: { intersect: false, mode: 'index' },
      locale: 'en',
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            label: (item: TooltipItem<'line'>) => {
              const value =
                item.dataset.yAxisID === 'right' ? formatRight(item.parsed.y ?? 0) : number.format(item.parsed.y ?? 0);
              return `${item.dataset.label ?? ''}: ${value}`;
            },
          },
          itemSort: (a, b) => (b.parsed.y ?? 0) - (a.parsed.y ?? 0),
        },
      },
      responsive: true,
      scales: {
        x: { grid: { display: false }, ticks: { autoSkipPadding: 16, maxRotation: 0 } },
        y: {
          beginAtZero: true,
          ticks: {
            ...(chart.yScale === 'logarithmic' && { callback: logTick }),
            // a count has no tick between two whole numbers
            ...(chart.yCounts && { precision: 0 }),
          },
          title: title(chart.yTitle),
          type: chart.yScale ?? 'linear',
        },
        ...(chart.rightAxis && {
          right: {
            beginAtZero: true,
            grid: { drawOnChartArea: false },
            position: 'right',
            ticks: { callback: (value) => formatRight(Number(value)) },
            title: title(chart.rightAxis.title),
            type: 'linear',
          },
        }),
      },
    },
    type: 'line',
  };
}

function pieConfig(chart: PieChartData): ChartConfiguration<'pie'> {
  const total = chart.data.reduce((sum, value) => sum + value, 0);
  return {
    data: {
      datasets: [
        {
          backgroundColor: chart.data.map((_, index) => markStyle(chart, index).color),
          // a gap of the surface between slices instead of a border
          borderColor: SURFACE,
          borderWidth: 2,
          data: [...chart.data],
        },
      ],
      labels: [...chart.labels],
    },
    options: {
      animation: false,
      cutout: '40%',
      locale: 'en',
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            label: (item: TooltipItem<'pie'>) =>
              `${item.label}: ${number.format(item.parsed)} (${number.format((item.parsed / total) * 100)}%)`,
          },
        },
      },
      responsive: true,
    },
    type: 'pie',
  };
}

export function toConfig(chart: ChartData): ChartConfiguration<'line'> | ChartConfiguration<'pie'> {
  return chart.type === 'pie' ? pieConfig(chart) : lineConfig(chart);
}

export { Chart as ChartJs };
