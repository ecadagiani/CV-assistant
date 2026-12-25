import { css, keyframes } from 'styled-components';

/*
 * While the keyboard of a touch screen is open, a finger must not drag the page: Safari 27.3 moves it up to 98 px past
 * its end, over an empty band.
 *
 * - A zoomed page stays free: one finger moves it around.
 * - In CSS, because once JavaScript cancels a touchmove, Safari gives no click to a finger that trembles.
 * - With pointer-events, because Safari only reads the touch-action of a text again when it repaints the text, which
 *   the change of an inherited property triggers. Its two values mean the same in HTML.
 */
const HELD_PAGE = ':root[data-keyboard]:not([data-zoomed])';

/** Only up and down are forbidden: in Chrome on Android, a finger that goes sideways moves the caret of a field. */
const NO_VERTICAL_DRAG = 'pan-x pinch-zoom';

/** For the page, and for what sets its own pointer-events. */
export const noPageDrag = css`
  ${HELD_PAGE} & {
    pointer-events: visiblepainted;
    touch-action: ${NO_VERTICAL_DRAG};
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
 * A scrollable box ignores the touch-action of the page: it needs its own, but only while it has nothing to scroll. An
 * animation on a scroll timeline tells: it only runs when there is something to scroll, and then frees the finger.
 * A browser without these timelines leaves the finger free in every box.
 */
const noPageDragUnlessScrolls = (scroller: 'nearest' | 'self') => css`
  @supports (animation-timeline: scroll()) {
    ${HELD_PAGE} & {
      touch-action: var(--touch-action, ${NO_VERTICAL_DRAG});
      animation: ${freeFinger} linear;
      animation-timeline: scroll(${scroller});
    }
  }
`;

/** For a scrollable box without another animation. */
export const noPageDragFromBox = noPageDragUnlessScrolls('self');

/** For the content of a scrollable box that has an animation of its own. */
export const noPageDragFromContent = noPageDragUnlessScrolls('nearest');
