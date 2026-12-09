import type { AdminStats } from '@cv-assistant/contract/admin.ts';

import type { StatsChart } from './types.ts';

/** Past this many slices, a pie can no longer be read: the smallest ones add up into a last "Other" slice. */
export const MAX_SLICES = 8;

/** The slices of a pie, largest first, the smallest ones summed into "Other" when there are too many. */
export function toSlices(entries: readonly { count: number; label: string }[]): { data: number[]; labels: string[] } {
  const sorted = [...entries].sort((a, b) => b.count - a.count);
  const kept = sorted.length > MAX_SLICES ? sorted.slice(0, MAX_SLICES - 1) : sorted;
  const others = sorted.slice(kept.length);
  const slices = others.length
    ? [...kept, { count: others.reduce((sum, entry) => sum + entry.count, 0), label: 'Other' }]
    : kept;
  return { data: slices.map((slice) => slice.count), labels: slices.map((slice) => slice.label) };
}

function pieChart(title: string, entries: readonly { count: number; label: string }[]): StatsChart {
  const slices = toSlices(entries);
  return {
    chart: { ...slices, type: 'pie', ...(entries.length > MAX_SLICES && { lastIsOther: true }) },
    title,
  };
}

export function getCountriesChart(stats: AdminStats): StatsChart {
  return pieChart(
    'Countries of the conversations',
    stats.ipCountryRepartition.map(({ count, country }) => ({ count, label: country })),
  );
}

export function getOriginsChart(stats: AdminStats): StatsChart {
  return pieChart(
    'Origins of the conversations',
    stats.originRepartition.map(({ count, origin }) => ({ count, label: origin })),
  );
}
