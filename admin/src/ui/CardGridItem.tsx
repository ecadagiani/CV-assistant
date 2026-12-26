import type { ReactNode } from 'react';

import { Grid } from '@mantine/core';

const SPANS = {
  full: 12,
  half: { base: 12, md: 6 },
  quarter: { base: 12, lg: 3, xs: 6 },
} as const;

type CardGridItemProps = {
  children: ReactNode;
  /** Its share of a wide screen: a narrower one gives it more room. */
  span: keyof typeof SPANS;
};

function CardGridItem({ children, span }: CardGridItemProps) {
  return (
    <Grid.Col miw={0} span={SPANS[span]}>
      {children}
    </Grid.Col>
  );
}

export default CardGridItem;
