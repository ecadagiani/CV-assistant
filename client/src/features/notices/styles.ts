import styled, { keyframes } from 'styled-components';

import { controlColors } from 'src/styles/controls';
import { underline } from 'src/styles/link';
import { lineStyle } from 'src/ui/NoticeLine';

export const Button = styled.button`
  flex: none;
  min-height: var(--target);
  margin-inline-start: -8px;
  padding: 0 8px;
  ${underline}

  &:focus-visible {
    outline-offset: -2px;
  }

  ${controlColors}
`;

const goOut = keyframes`
  to {
    background: transparent;
  }
`;

/** As wide as the line: the pointer anywhere on it holds the time to undo. */
export const Cleared = styled.div`
  ${lineStyle}
  flex: auto;
`;

export const Countdown = styled.span<{ $isHeld: boolean }>`
  display: flex;
  flex: none;
  flex-direction: row-reverse;
  gap: var(--cell-gap);

  /* a clock more than a movement: it goes on for a visitor who asks for less motion */
  i {
    width: var(--cell-small);
    height: var(--cell-small);
    background: var(--ink-1);
    box-shadow: inset 0 0 0 1px var(--ink-1);
    animation: ${goOut} forwards; /* at once, after a delay of its own */
    animation-play-state: ${({ $isHeld }) => ($isHeld ? 'paused' : 'running')};
  }

  @media (forced-colors: active) {
    i {
      forced-color-adjust: none;
    }
  }
`;
