import type { ReactNode } from 'react';

import { MantineProvider } from '@mantine/core';
import '@mantine/core/styles.css';

/**
 * The design system of the admin: the only place that loads the Mantine provider and stylesheet.
 */
function Theme({ children }: { children: ReactNode }) {
  return <MantineProvider>{children}</MantineProvider>;
}

export default Theme;
