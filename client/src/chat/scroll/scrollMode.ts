/**
 * Who moves the conversation. Its target is the place where the chat shows the last exchange (scrollTarget.ts).
 * - following: the chat keeps the conversation at its target.
 * - gliding: a smooth scroll of the chat is on its way to the target.
 * - above: the visitor scrolled up to read, and the chat moves nothing.
 * - under: the visitor reads the rest of an answer longer than the page, and the chat moves nothing.
 */
export type ScrollMode = 'above' | 'following' | 'gliding' | 'under';

/** Browsers round positions and heights: 1 px is neither a move nor a distance to the target. */
const POSITION_TOLERANCE = 1; // px
/**
 * A zoomed Chromium can rest 1.67 px above the end. This does not apply to a visitor who goes up: a slow scroll can
 * move by 2 px at a time, and each chunk of a stream would undo it.
 */
const AT_TARGET_TOLERANCE = 2; // px

/** Where the conversation is scrolled, and where its end and its target are at that time. */
export type TargetedPosition = { end: number; target: number; top: number };

type Scroll = {
  /** Where the conversation was at the last scroll that counted. */
  from: TargetedPosition;
  /** The visitor did something that can scroll since the chat last scrolled smoothly. */
  hasVisitorInput: boolean;
  to: TargetedPosition;
};

/**
 * Null for a move too short to count: the short moves of a slow scroll add up.
 * Not every move is the visitor's. The browser also moves the conversation when its content gets shorter, and when the
 * text above changes height, to keep in place what shows: Safari can miss by 40 px. So a move up is theirs only after
 * an input. A move down can come without one, from a screen reader or a search in the page, as long as the target has
 * not moved.
 */
export function modeAfterScroll(mode: ScrollMode, { from, hasVisitorInput, to }: Scroll): null | ScrollMode {
  const move = to.top - from.top;
  const distance = to.target - to.top;
  const isAboveTarget = distance > (move > 0 ? AT_TARGET_TOLERANCE : POSITION_TOLERANCE);
  if (isAboveTarget && to.end === from.end && Math.abs(move) <= POSITION_TOLERANCE) return null;
  if (mode === 'gliding' && !hasVisitorInput) return mode;

  const isContentShorter = to.end < from.end;
  if (isAboveTarget) {
    const hasVisitorGoneUp = move < -POSITION_TOLERANCE && hasVisitorInput && !isContentShorter;
    return hasVisitorGoneUp ? 'above' : mode;
  }
  if (distance >= -POSITION_TOLERANCE) return 'following';

  const isSameTarget = Math.abs(to.target - from.target) <= POSITION_TOLERANCE;
  const hasVisitorMoved = move !== 0 && !isContentShorter && (hasVisitorInput || isSameTarget);
  return mode === 'above' || hasVisitorMoved ? 'under' : mode;
}

type Resize = {
  isNewWidth: boolean;
  to: TargetedPosition;
};

/**
 * The text starts higher beside the head than under it. When a new width puts the head beside the text, a visitor who
 * has just started to read down from the question can be above it, or even no longer see it: the chat goes back to it.
 * Not when the width is the same: a keyboard hides the head only until it closes.
 */
export function modeAfterResize(mode: ScrollMode, { isNewWidth, to }: Resize): ScrollMode {
  return mode === 'under' && isNewWidth && to.top < to.target ? 'following' : mode;
}

export const isVisitorReading = (mode: ScrollMode): boolean => mode === 'above' || mode === 'under';

type Follow = {
  behavior: ScrollBehavior;
  /** From the conversation to its target. */
  distance: number;
};

/** Whether the chat scrolls to the target, and the mode that follows. */
export function decideFollow(
  mode: ScrollMode,
  { behavior, distance }: Follow,
): { mode: ScrollMode; shouldScroll: boolean } {
  if (isVisitorReading(mode)) return { mode, shouldScroll: false };
  // a smooth scroll with nowhere to go sends no event: the chat would wait for its end, and follow nothing more
  if (Math.abs(distance) <= AT_TARGET_TOLERANCE) return { mode: 'following', shouldScroll: false };
  if (behavior !== 'instant') return { mode: 'gliding', shouldScroll: true };
  // in Chromium, an instant scroll that interrupts a smooth one leaves the page up to 200 px away from the target
  return { mode, shouldScroll: mode !== 'gliding' };
}
