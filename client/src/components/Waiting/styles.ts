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
