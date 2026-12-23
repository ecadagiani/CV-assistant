import styled, { css, keyframes } from 'styled-components';

import { hoverColors, pressedColors } from 'src/styles/controls';

const lineStyle = css`
  display: flex;
  align-items: center;
  gap: 0 12px;
`;

const overTextStyle = css`
  position: absolute;
  inset: auto var(--inline-end) 100% var(--inline-start);
`;

export const Notice = styled.div`
  ${lineStyle}
  min-height: var(--target);
  color: var(--ink-1);
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);

  &:empty {
    min-height: 0;
  }

  /* the name of the welcome does not move: its text fades out above the notice (Conversation) */
  [data-arrival] & {
    ${overTextStyle}
  }

  /* a phone in landscape with its keyboard open has room for the input alone */
  @container page (height < 8rem) {
    ${overTextStyle}
  }
`;

export const Button = styled.button`
  flex: none;
  min-height: var(--target);
  margin-inline-start: -8px;
  padding: 0 8px;
  border: 0;
  background: none;
  color: inherit;
  text-decoration: underline 1px;
  text-underline-offset: 0.22em;
  cursor: pointer;

  &:focus-visible {
    outline-offset: -2px;
  }

  @media (hover: hover) {
    &:hover {
      ${hoverColors}
    }
  }

  &:active {
    ${pressedColors}
  }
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
