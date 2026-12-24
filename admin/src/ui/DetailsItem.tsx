import type { ReactNode } from 'react';

import { Box, Grid, Text } from '@mantine/core';

type DetailsItemProps = {
  children: ReactNode;
  label: string;
  /** Its width on a wide screen, in columns out of 12. */
  span?: number | undefined;
};

/** A label above its value. */
function DetailsItem({ children, label, span = 4 }: DetailsItemProps) {
  return (
    <Grid.Col miw={0} span={{ base: 12, sm: span }}>
      <Text c="dimmed" fw={500} size="xs" tt="uppercase">
        {label}
      </Text>
      <Box style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{children}</Box>
    </Grid.Col>
  );
}

export default DetailsItem;
