import type { ReactNode } from 'react';

import { Grid } from '@mantine/core';

import Panel from './Panel';

/** A group of DetailsItem on the page of a document. */
function DetailsSection({ children, title }: { children: ReactNode; title: string | undefined }) {
  return (
    <Panel title={title}>
      <Grid columns={12} gap="md">
        {children}
      </Grid>
    </Panel>
  );
}

export default DetailsSection;
