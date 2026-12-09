import type { ReactNode } from 'react';

import { Box, Center, Stack, Text } from '@mantine/core';
import { useEffect, useRef, useState } from 'react';

import type { ChartData } from 'src/utils/chartData';

import { isChartEmpty } from 'src/utils/chartData';

import { ChartJs, markStyle, toConfig } from './config.ts';
import Legend from './Legend.tsx';

type Props = {
  /** A line of help above the chart. */
  caption?: string | undefined;
  /** Give a new object to draw new data: the chart is rebuilt, and its legend starts over from the `hidden` series. */
  chart: ChartData;
  /** Shown in place of the chart when it would draw nothing. */
  empty: ReactNode;
  /** Names the chart for screen readers: its title. */
  label: string;
};

/** The height of the plot and its axes; the legend sits under it. */
const HEIGHT = { line: 280, pie: 240 };
/** A new database empties every chart: short placeholders keep the page scannable. */
const EMPTY_HEIGHT = 96;

function initiallyHidden(chart: ChartData): ReadonlySet<number> {
  if (chart.type === 'pie') return new Set();
  return new Set(chart.datasets.flatMap((series, index) => (series.hidden ? [index] : [])));
}

/**
 * A line or pie chart drawn by chart.js on a canvas, with a legend whose buttons hide or show a series or a slice.
 */
function Chart({ caption, chart, empty, label }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // the hidden items belong to one chart: new data starts over from what it hides
  const [visibility, setVisibility] = useState(() => ({ chart, hidden: initiallyHidden(chart) }));
  const hidden = visibility.chart === chart ? visibility.hidden : initiallyHidden(chart);
  const isEmpty = isChartEmpty(chart);
  const labels = chart.type === 'pie' ? chart.labels : chart.datasets.map((series) => series.label);

  useEffect(() => {
    if (!canvasRef.current || isEmpty) return;
    // rebuilt on each toggle: without animation, drawing a few hundred points again costs nothing
    const instance = new ChartJs(canvasRef.current, toConfig(chart));
    hidden.forEach((index) => {
      if (chart.type === 'pie') instance.toggleDataVisibility(index);
      else instance.setDatasetVisibility(index, false);
    });
    instance.update();
    return () => {
      instance.destroy();
    };
  }, [chart, hidden, isEmpty]);

  if (isEmpty) {
    return (
      <Center bg="gray.0" h={EMPTY_HEIGHT} style={{ borderRadius: 'var(--mantine-radius-sm)' }}>
        <Text c="dimmed" size="sm">
          {empty}
        </Text>
      </Center>
    );
  }

  const toggle = (index: number) => {
    const next = new Set(hidden);
    if (!next.delete(index)) next.add(index);
    setVisibility({ chart, hidden: next });
  };

  return (
    <Stack gap="xs">
      {caption && (
        <Text c="dimmed" size="sm">
          {caption}
        </Text>
      )}
      {/* chart.js sizes the canvas to this box, which must hold nothing else */}
      <Box h={HEIGHT[chart.type]} pos="relative">
        <canvas aria-label={label} ref={canvasRef} role="img" />
      </Box>
      {labels.length > 1 && (
        <Legend
          hidden={hidden}
          items={labels.map((itemLabel, index) => ({ ...markStyle(chart, index), label: itemLabel }))}
          onToggle={toggle}
          shape={chart.type === 'pie' ? 'square' : 'line'}
        />
      )}
    </Stack>
  );
}

export default Chart;
