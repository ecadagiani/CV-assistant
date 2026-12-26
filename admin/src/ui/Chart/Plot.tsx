import { Box } from '@mantine/core';
import { useEffect, useRef } from 'react';

import type { ChartData } from 'src/utils/chartData';

import { ChartJs } from './chartJs';
import { chartConfig } from './config';

const HEIGHT = { line: 280, pie: 240 };

type PlotProps = {
  chart: ChartData;
  /** The positions of the hidden lines or slices. */
  hidden: ReadonlySet<number>;
};

/** The drawing of a chart, by chart.js on a canvas. */
function Plot({ chart, hidden }: PlotProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(
    function drawChart() {
      if (!canvasRef.current) return undefined;
      const drawing = new ChartJs(canvasRef.current, chartConfig(chart));
      hidden.forEach((index) => {
        if (chart.type === 'pie') drawing.toggleDataVisibility(index);
        else drawing.setDatasetVisibility(index, false);
      });
      drawing.update();
      return function eraseChart() {
        drawing.destroy();
      };
    },
    [chart, hidden],
  );

  return (
    // chart.js gives the canvas the size of this box, which must hold nothing else
    <Box h={HEIGHT[chart.type]} pos="relative">
      <canvas aria-label={chart.title} ref={canvasRef} role="img" />
    </Box>
  );
}

export default Plot;
