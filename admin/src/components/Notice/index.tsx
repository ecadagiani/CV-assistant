import type { ReactNode } from 'react';

import { Alert } from '@mantine/core';

/**
 * A titled message box.
 */
function Notice({ children, title }: { children: ReactNode; title: string }) {
  return <Alert title={title}>{children}</Alert>;
}

export default Notice;
