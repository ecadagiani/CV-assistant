import styled, { css, keyframes } from 'styled-components';

const appear = keyframes`
  from {
    visibility: hidden;
  }
`;

/** For cells that are most often not needed: they show after a second. */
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

  /* the browser would paint every ground in the color of the page: the cells are nothing else */
  @media (forced-colors: active) {
    --unlit: Canvas;

    i {
      border: 1px solid CanvasText;
      forced-color-adjust: none;
    }
  }
`;
