/**
 * When the page changes its layout, as media queries: `@media ${MEDIA.phone}` in a style, `useMediaQuery(MEDIA.phone)`
 * in a component. In rem, so that a visitor who doubles the font size of the browser gets the layout of a window half
 * as wide.
 */
export const MEDIA = {
  /** A mouse or a trackpad: something can be pointed at without a press, and a focus opens no keyboard. */
  fine: '(hover: hover) and (pointer: fine)',
  phone: '(width < 37.5rem)',
  /** A phone in landscape, or a desktop zoomed at 200 %. */
  short: '(height < 30rem)',
  /** The text on the left, the head on the right. */
  side: '(width >= 52.5rem), (width >= 37.5rem) and (height < 30rem)',
  /** The head above the text: every page that is not `side`. */
  stacked: '(width < 37.5rem), (width < 52.5rem) and (height >= 30rem)',
} as const;
