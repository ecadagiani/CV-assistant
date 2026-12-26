/** Turns our charts into the configuration of chart.js. */
import type { ChartConfiguration } from 'chart.js';

import type { ChartData, LineChartData, PieChartData } from 'src/utils/chartData';

import { markStyle } from './markStyle';

const NUMBER = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const DOLLARS = new Intl.NumberFormat('en', { currency: 'USD', maximumFractionDigits: 4, style: 'currency' });
const COMMON_OPTIONS = { animation: false, locale: 'en', maintainAspectRatio: false, responsive: true } as const;

export function chartConfig(chart: ChartData): ChartConfiguration<'line'> | ChartConfiguration<'pie'> {
  return chart.type === 'pie' ? pieConfig(chart) : lineConfig(chart);
}

function pieConfig(chart: PieChartData): ChartConfiguration<'pie'> {
  const total = chart.values.reduce((sum, value) => sum + value, 0);
  return {
    data: {
      datasets: [
        {
          backgroundColor: chart.values.map((_, index) => markStyle(chart, index).color),
          borderColor: '#ffffff', // the color of the page, for a gap between the slices
          borderWidth: 2,
          data: [...chart.values],
        },
      ],
      labels: [...chart.labels],
    },
    options: {
      ...COMMON_OPTIONS,
      cutout: '40%',
      plugins: {
        tooltip: {
          callbacks: {
            label: ({ label, parsed }) =>
              `${label}: ${NUMBER.format(parsed)} (${NUMBER.format((parsed / total) * 100)}%)`,
          },
        },
      },
    },
    type: 'pie',
  };
}

function lineConfig(chart: LineChartData): ChartConfiguration<'line'> {
  const { leftAxis, rightAxis } = chart;
  const rightFormat = rightAxis?.unit === 'dollar' ? DOLLARS : NUMBER;
  return {
    data: {
      datasets: chart.lines.map((line, index) => {
        const { color, dash } = markStyle(chart, index);
        return {
          backgroundColor: color,
          borderColor: color,
          borderDash: [...dash],
          borderWidth: 2,
          data: [...line.values],
          label: line.label,
          pointHitRadius: 12,
          pointHoverRadius: 4,
          pointRadius: 0,
          yAxisID: line.axis ?? 'y',
        };
      }),
      labels: [...chart.labels],
    },
    options: {
      ...COMMON_OPTIONS,
      interaction: { intersect: false, mode: 'index' },
      plugins: {
        tooltip: {
          callbacks: {
            label: ({ dataset, parsed }) => {
              const format = dataset.yAxisID === 'right' ? rightFormat : NUMBER;
              return `${dataset.label ?? ''}: ${format.format(parsed.y ?? 0)}`;
            },
          },
          itemSort: (a, b) => (b.parsed.y ?? 0) - (a.parsed.y ?? 0),
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { autoSkipPadding: 16, maxRotation: 0 } },
        y: {
          beginAtZero: true,
          ticks: {
            ...(leftAxis?.scale === 'logarithmic' && { callback: logarithmicTick }),
            ...(leftAxis?.wholeNumbers && { precision: 0 }),
          },
          title: axisTitle(leftAxis?.title),
          type: leftAxis?.scale ?? 'linear',
        },
        ...(rightAxis && {
          right: {
            beginAtZero: true,
            grid: { drawOnChartArea: false },
            position: 'right',
            ticks: { callback: (value) => rightFormat.format(Number(value)) },
            title: axisTitle(rightAxis.title),
            type: 'linear',
          },
        }),
      },
    },
    type: 'line',
  };
}

const axisTitle = (text = '') => ({ display: text !== '', text });

/** Only 1, 3, 10, 30… have a label: more would overlap. */
function logarithmicTick(value: number | string): string | undefined {
  return /^[13]0*$/.test(String(value)) ? NUMBER.format(Number(value)) : undefined;
}
