import type { ReactNode } from 'react';

import { createTheme, MantineProvider } from '@mantine/core';
import '@mantine/core/styles.css';

const theme = createTheme({
  defaultRadius: 'md',
  primaryColor: 'indigo',
});

/**
 * The design system of the admin: the only place that loads the Mantine provider and stylesheet.
 */
function Theme({ children }: { children: ReactNode }) {
  return <MantineProvider theme={theme}>{children}</MantineProvider>;
}

export default Theme;
