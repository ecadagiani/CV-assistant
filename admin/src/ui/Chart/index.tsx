import { Center, Stack } from '@mantine/core';
import { useState } from 'react';

import type { ChartData } from 'src/utils/chartData';

import Caption from 'src/ui/Caption';
import { isChartEmpty } from 'src/utils/chartData';
import { withToggled } from 'src/utils/withToggled';

import Legend from './Legend';
import { markStyle } from './markStyle';
import Plot from './Plot';

type ChartProps = {
  chart: ChartData;
  /** Takes the place of a chart that has nothing to draw. */
  empty: string;
};

/** The positions of the lines that wait for a click on the legend. */
function hiddenAtFirst(chart: ChartData): ReadonlySet<number> {
  if (chart.type === 'pie') return new Set();
  return new Set(chart.lines.flatMap((line, index) => (line.hidden ? [index] : [])));
}

/** A line or pie chart, whose legend hides and shows its lines or its slices. */
function Chart({ chart, empty }: ChartProps) {
  // kept with its chart: new data start over from their own hidden lines
  const [visibility, setVisibility] = useState({ chart, hidden: hiddenAtFirst(chart) });
  const hidden = visibility.chart === chart ? visibility.hidden : hiddenAtFirst(chart);

  if (isChartEmpty(chart)) {
    return (
      <Center bg="gray.0" h={96} style={{ borderRadius: 'var(--mantine-radius-sm)' }}>
        <Caption>{empty}</Caption>
      </Center>
    );
  }

  const labels = chart.type === 'pie' ? chart.labels : chart.lines.map((line) => line.label);
  return (
    <Stack gap="xs">
      {chart.type === 'line' && chart.caption && <Caption>{chart.caption}</Caption>}
      <Plot chart={chart} hidden={hidden} />
      {labels.length > 1 && (
        <Legend
          hidden={hidden}
          items={labels.map((label, index) => ({ label, ...markStyle(chart, index) }))}
          onToggle={(index) => {
            setVisibility({ chart, hidden: withToggled(hidden, index) });
          }}
          shape={chart.type === 'pie' ? 'square' : 'line'}
        />
      )}
    </Stack>
  );
}

export default Chart;
