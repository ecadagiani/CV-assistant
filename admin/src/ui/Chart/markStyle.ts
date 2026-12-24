import type { ChartData } from 'src/utils/chartData';

/** Two neighbours stay distinct for a color-blind reader. */
const COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'] as const;
/** Past the 8 colors, the next lines take them again with a dash. */
const DASHES = [[], [6, 4], [2, 3], [10, 3, 2, 3]] as const;
/** From light to dark, for lines that have an order. */
const ORDERED_COLORS = ['#84b9f3', '#519ced', '#2370cd', '#1757ac', '#0e3d7e'] as const;
const OTHER_COLOR = '#a3a3a3';

export type MarkStyle = { color: string; dash: readonly number[] };

function styleAt(index: number): MarkStyle {
  const turn = Math.floor(index / COLORS.length);
  return { color: COLORS[index % COLORS.length] ?? COLORS[0], dash: DASHES[turn % DASHES.length] ?? DASHES[0] };
}

/** The color and the dash of a line or a slice, on the canvas as in the legend. */
export function markStyle(chart: ChartData, index: number): MarkStyle {
  if (chart.type === 'pie') {
    const isOther = chart.lastIsOther && index === chart.values.length - 1;
    return isOther ? { color: OTHER_COLOR, dash: [] } : styleAt(index);
  }
  if (chart.ordered) return { color: ORDERED_COLORS[index] ?? ORDERED_COLORS[4], dash: [] };
  // the dash also sets the lines of the right axis apart
  return chart.lines[index]?.axis === 'right' ? { ...styleAt(index), dash: [6, 4] } : styleAt(index);
}
