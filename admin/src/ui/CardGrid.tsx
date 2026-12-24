import type { ReactNode } from 'react';

import { Grid } from '@mantine/core';

/** A grid of CardGridItem. */
function CardGrid({ children }: { children: ReactNode }) {
  return (
    <Grid columns={12} gap="md">
      {children}
    </Grid>
  );
}

export default CardGrid;
