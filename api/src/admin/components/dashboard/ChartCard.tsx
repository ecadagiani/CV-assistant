import type { ReactNode } from 'react';

import { Box, H5, Text } from '@adminjs/design-system';
import React from 'react';
import { Chart } from 'react-google-charts';

import { Card, NumberChart } from './styles.ts';

/** What a card shows: a figure, or a Google chart. */
export type ChartCardContent = {
  boxWidth?: number[] | undefined;
  title: string;
} & (
  | {
      chartHeight?: string | undefined;
      chartType: 'LineChart' | 'PieChart';
      chartWidth?: string | undefined;
      data: unknown[][];
      options?: Record<string, unknown>;
      type: 'chart';
    }
  | { data: number | string; type: 'number' }
);

type ChartCardProps = { controllers?: ReactNode | undefined; link?: string | undefined } & ChartCardContent;

/** Full width on a phone, half width from the next breakpoint up. */
const DEFAULT_BOX_WIDTH = [1, 1 / 2];

export function ChartCard({ boxWidth = DEFAULT_BOX_WIDTH, controllers, link, title, ...chart }: ChartCardProps) {
  return (
    <Box p="lg" width={boxWidth}>
      <Card as={link && 'a'} href={link}>
        {controllers}
        <Text textAlign="center">
          {chart.type === 'number' && <NumberChart variant="lg">{chart.data}</NumberChart>}
          {chart.type === 'chart' && (
            <Chart
              chartType={chart.chartType}
              data={chart.data}
              height={chart.chartHeight ?? '400px'}
              options={chart.options ?? {}}
              width={chart.chartWidth ?? '100%'}
            />
          )}
          <H5 mt="md">{title}</H5>
        </Text>
      </Card>
    </Box>
  );
}

export default ChartCard;
