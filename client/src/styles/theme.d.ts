import 'styled-components';

// The theme that StyleProvider gives to the styled components
declare module 'styled-components' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- a declaration merge needs an interface
  export interface DefaultTheme {
    baseFontSize: number;
    isBigFont: boolean;
    isUsingKeyboard: boolean;
  }
}
