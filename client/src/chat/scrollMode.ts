import type { ScrollPosition } from './listGeometry';

/**
 * Who moves the conversation. Its target is the place where the chat shows the last exchange: see
 * scroll.ts.
 * - following: the chat keeps the conversation at its target.
 * - gliding: the smooth scroll of the chat is on its way to the target.
 * - above: the visitor scrolled up to read, and the chat moves nothing.
 * - under: the visitor reads the rest of an answer longer than the page, and the chat moves nothing.
 */
export type ScrollMode = 'above' | 'following' | 'gliding' | 'under';

/** The browser rounds the position and the heights: 1 px is neither a move nor a distance to the target. */
const POSITION_TOLERANCE = 1; // px
/**
 * How far from the target the browser can stop: a zoomed Chromium rests up to 1.67 px above the end.
 * Not for a visitor who goes up: a slow scroll can move by 2 px at a time, and each chunk of a stream would undo it.
 */
export const AT_TARGET_TOLERANCE = 2; // px

/** Where the conversation is scrolled, and where its target is at that time. */
export type TargetedPosition = { target: number } & ScrollPosition;

type Scroll = {
  /** Where the conversation was the last time that this function counted a move, and where it is now. */
  from: TargetedPosition;
  /** Whether the visitor did something to the list since the chat last glided, or was asked for its target. */
  hasVisitorInput: boolean;
  to: TargetedPosition;
};

/**
 * Tells what a scroll changes, or null for a move too short to count: the short moves of a slow scroll add up.
 * The distance to the target is not enough to tell that the visitor left it: an image that loads moves the target away.
 * The browser also moves the content by itself: when it gets shorter, and when the text above changes its height, to hold
 * in place what shows. Safari can miss that place by 40 px. So a move that comes with a shorter content is never one of
 * the visitor, and one that comes with another target is theirs only if they did something to the list: the text above
 * moves the target, and an answer that grows under the page leaves it where it was. Without a sign of them, a move down
 * can still be theirs, as with a screen reader or a search in the page, but not a move up.
 */
export function readScroll(mode: ScrollMode, { from, hasVisitorInput, to }: Scroll): null | ScrollMode {
  const distance = to.target - to.top;
  const move = to.top - from.top;
  const isAboveTarget = distance > (move > 0 ? AT_TARGET_TOLERANCE : POSITION_TOLERANCE);
  if (isAboveTarget && to.end === from.end && Math.abs(move) <= POSITION_TOLERANCE) return null;
  if (mode === 'gliding' && !hasVisitorInput) return mode;

  const isSameTarget = Math.abs(to.target - from.target) <= POSITION_TOLERANCE;
  const canBeVisitor = to.end >= from.end && (hasVisitorInput || isSameTarget);
  if (isAboveTarget) return move < -POSITION_TOLERANCE && canBeVisitor && hasVisitorInput ? 'above' : mode;
  if (distance >= -POSITION_TOLERANCE) return 'following';
  // a target that moves up leaves them under it too: the chat goes up with it for those who follow
  return mode === 'above' || (move !== 0 && canBeVisitor) ? 'under' : mode;
}
