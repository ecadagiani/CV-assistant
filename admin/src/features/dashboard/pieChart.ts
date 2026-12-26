import type { PieChartData } from 'src/utils/chartData';

type Slice = { count: number; label: string };

/** A pie with more slices cannot be read: the smallest ones add up into "Other". */
const MAX_SLICES = 8;

/** A pie, the largest slice first. */
export function pieChart(title: string, slices: readonly Slice[]): PieChartData {
  const sorted = [...slices].sort((a, b) => b.count - a.count);
  if (sorted.length <= MAX_SLICES) return toPie(title, sorted);

  const kept = sorted.slice(0, MAX_SLICES - 1);
  const otherCount = sorted.slice(MAX_SLICES - 1).reduce((sum, { count }) => sum + count, 0);
  return { ...toPie(title, [...kept, { count: otherCount, label: 'Other' }]), lastIsOther: true };
}

function toPie(title: string, slices: readonly Slice[]): PieChartData {
  return { labels: slices.map(({ label }) => label), title, type: 'pie', values: slices.map(({ count }) => count) };
}
