import type { CSSVariablesResolver } from '@mantine/core';
import type { ReactNode } from 'react';

import { createTheme, MantineProvider } from '@mantine/core';
import '@mantine/core/styles.css';

const theme = createTheme({
  defaultRadius: 'md',
  primaryColor: 'indigo',
});

// the secondary text (labels, subtitles, captions) at 12 to 14 px: gray.6 reads at 3.3:1 on white, gray.7 at 8:1
const resolver: CSSVariablesResolver = () => ({
  dark: {},
  light: { '--mantine-color-dimmed': 'var(--mantine-color-gray-7)' },
  variables: {},
});

/**
 * The design system of the admin: the only place that loads the Mantine provider and stylesheet.
 */
function Theme({ children }: { children: ReactNode }) {
  return (
    <MantineProvider cssVariablesResolver={resolver} theme={theme}>
      {children}
    </MantineProvider>
  );
}

export default Theme;
