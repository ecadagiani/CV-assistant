/** The Enter that ends a composition has this code in Safari, which sets `isComposing` back to false too early. */
const COMPOSITION_KEY_CODE = 229;

/** Whether a key composes a character, such as a Japanese one, rather than acts on the page. */
export const isComposing = (event: KeyboardEvent): boolean =>
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- see COMPOSITION_KEY_CODE
  event.isComposing || event.keyCode === COMPOSITION_KEY_CODE;

/** Whether the keyboard of a touch screen is open, as useVisibleViewport marks it. */
export const isScreenKeyboardOpen = (): boolean => document.documentElement.hasAttribute('data-keyboard');
