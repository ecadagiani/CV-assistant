import type { ReactNode } from 'react';

import { Stack, Text } from '@mantine/core';

/** Links of the menu, under a label. */
function NavGroup({ children, label }: { children: ReactNode; label: string }) {
  return (
    <Stack gap={2}>
      <Text c="dimmed" fw={600} px="sm" size="xs" tt="uppercase">
        {label}
      </Text>
      {children}
    </Stack>
  );
}

export default NavGroup;
