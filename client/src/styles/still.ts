import { css, keyframes } from 'styled-components';

/**
 * Over the keyboard of a touch screen, a finger that scrolls nothing leaves the page in its place. Safari 27.3 would move
 * it up to 98 px past its end, where nothing is drawn, and take them off the visual viewport: useVisibleViewport would
 * make the page as much shorter, over an empty band.
 * Not on a zoomed page, which one finger moves around. Not in JavaScript either: once a touchmove is canceled, Safari
 * gives no click to a finger that trembles on a button.
 */
const HELD_PAGE = ':root[data-keyboard]:not([data-zoomed])';

export const stillPage = css`
  ${HELD_PAGE} & {
    touch-action: pinch-zoom;
  }
`;

const scrolls = keyframes`
  from,
  to {
    --gestures: auto;
    --finger-end: contain;
  }
`;

/**
 * The same for a box that scrolls once its content is larger than it: the gestures of the page stop at such a box, even
 * when it has nothing to scroll. The timeline of its scroll tells it: without anything to scroll, the animation does not
 * run. A box inside one that scrolls inherits its --gestures, and leaves it the finger. A browser without these timelines
 * keeps its gestures in the boxes.
 * @param scroller - whose scroll it is: the box itself, or the nearest one around it, for a box with another animation
 */
export const stillBox = (scroller: 'nearest' | 'self' = 'self') => css`
  @supports (animation-timeline: scroll()) {
    ${HELD_PAGE} & {
      overscroll-behavior: var(--finger-end, auto);
      touch-action: var(--gestures, pinch-zoom);
      animation: ${scrolls} linear;
      animation-timeline: scroll(${scroller});
    }
  }
`;
