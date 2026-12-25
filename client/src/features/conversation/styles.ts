import styled, { css } from 'styled-components';

import { BAND, NO_KEYBOARD, whenBandFits } from 'src/styles/band';
import { MEDIA } from 'src/styles/breakpoints';
import { noPageDragFromBox } from 'src/styles/noPageDrag';
import { appearLate } from 'src/ui/Waiting/styles';

/**
 * The conversation scrolls here, not in the page itself. ChatPage sets --veil-target, --veil-at-last-answer, --fade
 * and --covered.
 */
export const Scroller = styled.div`
  --veil: var(--veil-target);

  height: 100%;
  overflow: hidden auto;
  overscroll-behavior: auto contain; /* sideways, a finger can still move a zoomed page */
  scroll-behavior: smooth;

  /* where a scroll stops, by the chat or the browser: under the head, and above the end of the page */
  scroll-padding-block: calc(var(--veil-at-last-answer) + var(--fade) + 4px) calc(var(--covered) + var(--text-bottom));
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--ink-2) 50%, transparent) transparent;
  mask-image: linear-gradient(
    to bottom,
    transparent var(--veil),
    var(--ink-1) calc(var(--veil) + var(--fade)),
    var(--ink-1) calc(100% - var(--covered) - 16px),
    transparent calc(100% - var(--covered))
  );
  transition: --veil var(--d-veil);
  ${noPageDragFromBox}

  /* ChatPage draws the ring around it */
  &:focus-visible {
    outline: none;
  }

  @media (prefers-reduced-motion: reduce) {
    scroll-behavior: auto;
  }

  @media print {
    height: auto;
    overflow: visible;
    mask-image: none;
  }
`;

/** Until the first question: the title, the greeting, and the head above them. */
const arrivalStyle = css`
  gap: 2.25rem;
  padding-top: calc(var(--top-line) + 6px);

  @media ${MEDIA.short} {
    gap: 1.25rem;
  }

  @media ${MEDIA.stacked} {
    gap: 1.25rem;
    padding-block: ${BAND.above} var(--text-bottom);
  }

  @media ${MEDIA.phone} and (height < 640px) {
    gap: 0.75rem;
    padding-bottom: 16px;
  }
`;

/**
 * The column of the text. A short conversation stands at its bottom, just above the input, when the head is beside the
 * text; and at its top, right under the head, when the head is above it.
 */
export const Flow = styled.div<{ $isArrival: boolean }>`
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: 100%;
  padding: var(--band-space) var(--inline-end) var(--text-bottom) var(--inline-start);

  > * {
    flex: none;
    width: 100%;
    max-width: 40rem;
  }

  @media ${MEDIA.stacked} {
    justify-content: flex-start;
    padding-bottom: calc(var(--text-bottom) + var(--free-space, 0px)); /* set by src/chat/scroll */
  }

  ${({ $isArrival }) => $isArrival && arrivalStyle}

  @media print {
    padding: 0;
  }
`;

/** Above the welcome, the head takes what the text leaves: from 150 px to 46 % of the page, margins included. */
export const WelcomeHeadSlot = styled.div`
  display: none;

  ${whenBandFits(css`
    ${NO_KEYBOARD} & {
      position: sticky;
      top: ${BAND.above};
      display: block;
      flex: 1 0 ${BAND.minHeadHeight};
      max-height: calc(var(--page-height) * 0.46 - ${BAND.margins});
      width: auto;
      margin: 0 calc(1.5 * var(--target) - 10px + 1ch) 14px; /* on the right, up to the letters of the language */
      pointer-events: none;

      /* with the gap of the column, the name is 28 px under the band, and 4 px on a short phone */

      @media ${MEDIA.phone} and (height < 640px) {
        margin-bottom: -2px;
      }
    }
  `)}
`;

export const Exchanges = styled.div<{ $isArrival: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--gap-exchange);

  /* keeps room for the greeting and the note under it: the name does not move when they come */
  ${({ $isArrival }) =>
    $isArrival &&
    css`
      --gap-block: 0.75rem;

      align-content: start;
      min-height: calc(1lh + 2 * var(--t-small-line) + var(--gap-block));

      @container list (width < 46rem) {
        min-height: calc(2lh + 3 * var(--t-small-line) + var(--gap-block));
      }

      @container list (width < 24rem) {
        min-height: calc(2lh + 4 * var(--t-small-line) + var(--gap-block));
      }
    `}
`;

/** Holds the waiting cells back: most often, the greeting comes before they show. */
export const Opening = styled.div`
  ${appearLate}
`;
