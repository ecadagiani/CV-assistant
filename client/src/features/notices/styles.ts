import styled, { css, keyframes } from 'styled-components';

import { controlColors } from 'src/styles/controls';
import { underline } from 'src/styles/link';

const lineStyle = css`
  display: flex;
  align-items: center;
  gap: 0 12px;
`;

const overTextStyle = css`
  position: absolute;
  inset: auto var(--inline-end) 100% var(--inline-start);
`;

/** The line above the input, which takes no room while it is empty. */
export const NoticeLine = styled.div`
  ${lineStyle}
  min-height: var(--target);
  color: var(--ink-1);
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);

  &:empty {
    min-height: 0;
  }

  /* over the welcome, which must not move: its text fades out behind the notice (--covered, in ChatPage) */
  [data-arrival] & {
    ${overTextStyle}
  }

  /* a phone in landscape with its keyboard open only has room for the input */
  @container page (height < 8rem) {
    ${overTextStyle}
  }
`;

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

/** As wide as the line: pointing anywhere on it pauses the countdown. */
export const Cleared = styled.div`
  ${lineStyle}
  flex: auto;
`;

export const Countdown = styled.span<{ $isHeld: boolean }>`
  display: flex;
  flex: none;
  flex-direction: row-reverse;
  gap: var(--cell-gap);

  /* a clock rather than a movement: it also runs for a visitor who asks for less motion */
  i {
    width: var(--cell-small);
    height: var(--cell-small);
    background: var(--ink-1);
    box-shadow: inset 0 0 0 1px var(--ink-1);
    animation: ${goOut} forwards; /* no duration: each cell goes out at once, after its own delay */
    animation-play-state: ${({ $isHeld }) => ($isHeld ? 'paused' : 'running')};
  }

  @media (forced-colors: active) {
    i {
      forced-color-adjust: none;
    }
  }
`;
