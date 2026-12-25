/** What the keyboard of a touch screen leaves of the page. Sizes are in px. */

/** Below this share of the tallest page, a keyboard is open. */
const KEYBOARD_RATIO = 0.75;

/** What can be covered without a keyboard: a bar, or the room that some iOS 26 versions keep once theirs is closed. */
const COVERED_TOLERANCE = 120;

type Size = { height: number; width: number };

/** Gives the tallest page seen at the current width: when a phone turns, it starts again. */
export const keepTallest = (tallest: Size, page: Size): Size =>
  tallest.width === page.width && tallest.height > page.height ? tallest : page;

type KeyboardSigns = {
  isTouchScreen: boolean;
  /** A field that opens a keyboard has the focus. */
  isWriting: boolean;
  /** Some browsers shrink the whole page: only its height before the keyboard tells. */
  tallestHeight: number;
  visibleHeight: number;
};

export const isKeyboardOpen = ({ isTouchScreen, isWriting, tallestHeight, visibleHeight }: KeyboardSigns): boolean =>
  isTouchScreen && isWriting && visibleHeight < KEYBOARD_RATIO * tallestHeight;

type CoveredPage = {
  /** When no field has the focus, Safari 27.3 can still give the height above a keyboard that has closed. */
  isWriting: boolean;
  isZoomed: boolean;
  offsetTop: number;
  pageHeight: number;
  visibleHeight: number;
};

/** Gives the part of the page that the keyboard leaves in sight, or null when nothing covers the page. */
export function getVisiblePart({
  isWriting,
  isZoomed,
  offsetTop,
  pageHeight,
  visibleHeight,
}: CoveredPage): { height: number; top: number } | null {
  const isCovered = pageHeight - visibleHeight > COVERED_TOLERANCE;
  return isWriting && !isZoomed && isCovered ? { height: visibleHeight, top: offsetTop } : null;
}
