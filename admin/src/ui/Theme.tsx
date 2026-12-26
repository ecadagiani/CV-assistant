import type { CSSVariablesResolver } from '@mantine/core';
import type { ReactNode } from 'react';

import { createTheme, MantineProvider } from '@mantine/core';
import '@mantine/core/styles.css';

const theme = createTheme({ defaultRadius: 'md', primaryColor: 'indigo' });

const cssVariables: CSSVariablesResolver = () => ({
  dark: {},
  // the secondary text: the gray of Mantine has a contrast of 3.3:1 on white, this one 8:1
  light: { '--mantine-color-dimmed': 'var(--mantine-color-gray-7)' },
  variables: {},
});

/** What every component of Mantine needs around it. */
function Theme({ children }: { children: ReactNode }) {
  return (
    <MantineProvider cssVariablesResolver={cssVariables} theme={theme}>
      {children}
    </MantineProvider>
  );
}

export default Theme;
