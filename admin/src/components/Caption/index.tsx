import type { ReactNode } from 'react';

import { Text } from '@mantine/core';

/**
 * A secondary line of text, such as a count or the cost of a request.
 */
function Caption({ children }: { children: ReactNode }) {
  return (
    <Text c="dimmed" size="sm">
      {children}
    </Text>
  );
}

export default Caption;
