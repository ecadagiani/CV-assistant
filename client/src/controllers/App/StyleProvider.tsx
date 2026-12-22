import type { ReactNode } from 'react';

import { useState } from 'react';
import { createGlobalStyle, ThemeProvider } from 'styled-components';

import { FONT_FAMILY, FONT_SIZE, getBaseFontSize } from 'src/styles';
import { colors } from 'src/styles/colors';

const GlobalStyle = createGlobalStyle`
  body {
    /* white bubbles and dark text: this page has no dark colors, whatever the system asks */
    color-scheme: light;
    font-family: ${FONT_FAMILY};
    font-size: ${FONT_SIZE.medium};
    font-weight: 300;
    color: ${colors.system.text};
  }
`;

function StyleProvider({ children }: { children: ReactNode }) {
  // measured once, on the first render: the font size the visitor set in the browser
  const [baseFontSize] = useState(getBaseFontSize);
  const theme = {
    baseFontSize,
    isBigFont: baseFontSize >= 30,
  };

  return (
    <ThemeProvider theme={theme}>
      <GlobalStyle />
      {children}
    </ThemeProvider>
  );
}

export default StyleProvider;
