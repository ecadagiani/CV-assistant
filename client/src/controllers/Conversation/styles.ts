import styled, { css, keyframes } from 'styled-components';

import { BAND, NO_KEYBOARD, whenBandFits } from 'src/styles/band';
import { MEDIA } from 'src/styles/breakpoints';

/** The one element of the page that scrolls. --veil-rest, --veil-end and --fade come from the area of the conversation (Chat). */
export const Scroller = styled.div`
  --veil: var(--veil-end);

  height: 100%;
  overflow: hidden auto;
  overscroll-behavior: contain;
  scroll-behavior: smooth;

  /* where the scroll of the chat stops, and the one of the browser: under the head, and above the end of the page */
  scroll-padding-block: calc(var(--veil-rest) + var(--fade) + 4px) var(--text-bottom);
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--ink-2) 50%, transparent) transparent;
  mask-image: linear-gradient(
    to bottom,
    transparent var(--veil),
    var(--ink-1) calc(var(--veil) + var(--fade)),
    var(--ink-1) calc(100% - 16px),
    transparent
  );
  transition: --veil var(--d-veil);

  /* the area around it draws the ring (Chat) */
  &:focus-visible {
    outline: none;
  }

  @media (prefers-reduced-motion: reduce) {
    scroll-behavior: auto;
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

/** The column of the text. Beside the head, it stands just above the input; under the head, it starts right under it. */
export const Flow = styled.div<{ $isArrival: boolean }>`
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: 100%;
  padding: var(--band-room) var(--inline-end) var(--text-bottom) var(--inline-start);

  > * {
    flex: none;
    width: 100%;
    max-width: 40rem;
  }

  @media ${MEDIA.stacked} {
    justify-content: flex-start;
    padding-bottom: calc(var(--text-bottom) + var(--free-room, 0px)); /* --free-room comes from src/chat/scroll.ts */
  }

  ${({ $isArrival }) => $isArrival && arrivalStyle}
`;

/** Above the welcome, the head takes what the text leaves: from 150 px to 46 % of the page, with what is around it. */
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
      margin: 0 calc(1.5 * var(--target) - 10px + 1ch) 14px; /* up to the letters of the language, on the right */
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

  /* the room of the greeting and of the privacy line under it: the name does not move when they come */
  ${({ $isArrival }) =>
    $isArrival &&
    css`
      --gap-block: 0.75rem;

      align-content: start;
      min-height: calc(4lh + var(--gap-block));

      @container list (width < 46rem) {
        min-height: calc(5lh + var(--gap-block));
      }

      @container list (width < 35.5rem) {
        min-height: calc(6lh + var(--gap-block));
      }

      @container list (width < 24rem) {
        min-height: calc(7lh + var(--gap-block));
      }
    `}
`;

const appear = keyframes`
  from {
    visibility: hidden;
  }
`;

/** Around the cells while the page opens: most often, the answer comes before them. */
export const Opening = styled.div`
  animation: ${appear} var(--delay-opening) steps(1, end);
`;

const travel = keyframes`
  0% {
    background: var(--signal);
  }

  20%,
  100% {
    background: var(--rule);
  }
`;

export const Waiting = styled.div`
  display: flex;
  gap: var(--cell-gap);
  align-items: center;
  height: 1lh;

  i {
    width: var(--cell);
    height: var(--cell);
    background: var(--rule);
    animation: ${travel} var(--d-wait) steps(1, end) infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    i:first-child {
      background: var(--signal);
    }
  }
`;

/** Around the blocks that have light colors of their own, whatever the theme. */
export const LightPanel = styled.div`
  --ink: var(--ink-1);

  padding: 0.75rem;
  background: var(--panel);
  color: var(--ink);
  color-scheme: light;
`;
