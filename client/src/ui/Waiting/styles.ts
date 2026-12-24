import styled, { css, keyframes } from 'styled-components';

const appear = keyframes`
  from {
    visibility: hidden;
  }
`;

/** Shows only after a second: most of the time, the wait is over by then. */
export const appearLate = css`
  animation: ${appear} var(--delay-late) steps(1, end);
`;

const travel = keyframes`
  0% {
    background: var(--signal);
  }

  20%,
  100% {
    background: var(--unlit);
  }
`;

export const Waiting = styled.span`
  --unlit: var(--rule);

  display: flex;
  gap: var(--cell-gap);
  align-items: center;
  height: 1lh;

  i {
    width: var(--cell);
    height: var(--cell);
    background: var(--unlit);
    animation: ${travel} var(--d-wait) steps(1, end) infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    i:first-child {
      background: var(--signal);
    }
  }

  /* the browser paints every background in the color of the page, and a cell is nothing but its background */
  @media (forced-colors: active) {
    --unlit: Canvas;

    i {
      border: 1px solid CanvasText;
      forced-color-adjust: none;
    }
  }
`;
