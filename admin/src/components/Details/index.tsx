import type { ReactNode } from 'react';

import { Box, Grid, Text } from '@mantine/core';

import Panel from 'src/components/Panel';

type SectionProps = { children: ReactNode; title?: string | undefined };

/**
 * A group of fields of a document on its page, under an optional title. Its items are DetailsItem.
 */
export function DetailsSection({ children, title }: SectionProps) {
  return (
    <Panel title={title}>
      <Grid columns={12} gap="md">
        {children}
      </Grid>
    </Panel>
  );
}

type ItemProps = {
  children: ReactNode;
  label: string;
  /** Width on a wide screen, out of 12 columns: 4 (a third) by default, 6 a half, 12 the whole line. */
  span?: number | undefined;
};

/**
 * A label above its value; full width on a phone.
 */
export function DetailsItem({ children, label, span = 4 }: ItemProps) {
  return (
    <Grid.Col miw={0} span={{ base: 12, sm: span }}>
      <Text c="dimmed" fw={500} size="xs" tt="uppercase">
        {label}
      </Text>
      <Box style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{children}</Box>
    </Grid.Col>
  );
}
