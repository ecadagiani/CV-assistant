import { css, keyframes } from 'styled-components';

/**
 * While the keyboard of a touch screen is open, a finger that scrolls nothing leaves the page in its place. Safari 27.3
 * would move it up to 98 px past its end, where nothing is drawn, and take them off the visual viewport: useVisibleViewport
 * would make the page as much shorter, over an empty band.
 * Not on a zoomed page, which one finger moves around. Not in JavaScript either: once a touchmove is canceled, Safari
 * gives no click to a finger that trembles on a button.
 *
 * pointer-events changes with touch-action, between two values that mean the same in HTML: Safari reads the touch-action
 * of a text again only when it draws the text again, which a change of this inherited property makes it do.
 */
const HELD_PAGE = ':root[data-keyboard]:not([data-zoomed])';

/** All but up and down. Sideways, a finger moves the caret of a field in Chrome on Android. */
const STILL = 'pan-x pinch-zoom';

/** For the page, and for what has a pointer-events of its own: it does not inherit the one that changes. */
export const stillPage = css`
  ${HELD_PAGE} & {
    pointer-events: visiblepainted;
    touch-action: ${STILL};
  }
`;

const freeFinger = keyframes`
  from,
  to {
    --touch-action: auto;

    pointer-events: auto;
  }
`;

/**
 * A box that can scroll does not take the touch-action of the page around it: it needs its own, and only while it has
 * nothing to scroll. CSS tells it by an animation on the timeline of a scroll, which runs only if there is something to
 * scroll: it then frees the finger, for the box and for all that it holds.
 * Without these timelines, a browser leaves the finger free in every box.
 */
const stillUnlessScrolls = (scroller: 'nearest' | 'self') => css`
  @supports (animation-timeline: scroll()) {
    ${HELD_PAGE} & {
      touch-action: var(--touch-action, ${STILL});
      animation: ${freeFinger} linear;
      animation-timeline: scroll(${scroller});
    }
  }
`;

/** For a box that can scroll, and that has no other animation. */
export const stillBox = stillUnlessScrolls('self');

/** For the content of a box that can scroll and that has an animation of its own. */
export const stillContent = stillUnlessScrolls('nearest');
