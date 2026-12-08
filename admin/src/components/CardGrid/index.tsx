import type { ReactNode } from 'react';

import { Grid } from '@mantine/core';

/**
 * A grid of cards: CardGridItem children, which wrap to full width on a phone.
 */
export function CardGrid({ children }: { children: ReactNode }) {
  return (
    <Grid columns={12} gap="md">
      {children}
    </Grid>
  );
}

const SPANS = {
  full: 12,
  half: { base: 12, md: 6 },
  quarter: { base: 12, lg: 3, xs: 6 },
} as const;

type ItemProps = {
  children: ReactNode;
  /** Its width on a wide screen; narrower screens give each card more room. */
  span: keyof typeof SPANS;
};

export function CardGridItem({ children, span }: ItemProps) {
  return (
    <Grid.Col miw={0} span={SPANS[span]}>
      {children}
    </Grid.Col>
  );
}
