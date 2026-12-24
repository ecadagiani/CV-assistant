/** The code of the Enter that ends a composition in Safari, which says too early that the composition is over. */
const COMPOSITION_KEY_CODE = 229;

/**
 * Whether the key belongs to the keyboard of the visitor, which composes a character (Japanese, an accent), and not to
 * the page.
 */
export const isComposing = (event: KeyboardEvent): boolean =>
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- the only sign that Safari gives
  event.isComposing || event.keyCode === COMPOSITION_KEY_CODE;

/** Whether the keyboard of a touch screen is open, as useVisibleViewport sees it. */
export const isScreenKeyboardOpen = (): boolean => document.documentElement.hasAttribute('data-keyboard');
