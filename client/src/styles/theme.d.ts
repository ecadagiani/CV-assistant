import 'styled-components';

// The theme that StyleProvider gives to the styled components
declare module 'styled-components' {
  export interface DefaultTheme {
    baseFontSize: number;
    isBigFont: boolean;
    isUsingKeyboard: boolean;
  }
}
