import type { ReactNode } from 'react';

import { useEffect, useMemo, useState } from 'react';
import { createGlobalStyle, ThemeProvider } from 'styled-components';

import useEventListener from 'src/hooks/useEventListener';

import { FONT_FAMILY, FONT_SIZE } from '.';
import { colors } from './colors';

const GlobalStyle = createGlobalStyle<{ $isUsingKeyboard: boolean }>`
  html {
    box-sizing: border-box;
  }

  *, *::before, *::after {
    box-sizing: inherit;
  }

  body {
    margin: 0;
    font-family: ${FONT_FAMILY};
    font-size: ${FONT_SIZE.medium};
    font-weight: 300;
    color: ${colors.system.text};
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }
  
  :focus{
    outline: ${({ $isUsingKeyboard }) => ($isUsingKeyboard ? ' #08f auto 2px;' : 'none')}
  }
`;

function StyleProvider({ children }: { children: ReactNode }) {
  const [baseFontSize, setBaseFontSize] = useState(16);
  const [isUsingKeyboard, setIsUsingKeyboard] = useState(false);
  useEventListener('mousedown', () => {
    setIsUsingKeyboard(false);
  });
  useEventListener('keydown', (event) => {
    if (event instanceof KeyboardEvent && event.key === 'Tab') {
      setIsUsingKeyboard(true);
    }
  });

  useEffect(() => {
    const measure = document.createElement('div');
    measure.style.height = '10em';
    document.body.appendChild(measure);
    setBaseFontSize(measure.offsetHeight / 10);
    document.body.removeChild(measure);
  }, []);
  const theme = useMemo(
    () => ({
      baseFontSize,
      isBigFont: baseFontSize >= 30,
      isUsingKeyboard,
    }),
    [isUsingKeyboard, baseFontSize],
  );

  return (
    <ThemeProvider theme={theme}>
      <GlobalStyle $isUsingKeyboard={isUsingKeyboard} />
      {children}
    </ThemeProvider>
  );
}

export default StyleProvider;
