import styled from 'styled-components';

import { fullColors } from 'src/styles/controls';
import { noPageDrag } from 'src/styles/noPageDrag';

/** Over the end of the conversation, on the right of the input. */
export const Overlay = styled.div`
  position: absolute;
  inset: auto var(--inline-end) 100% var(--inline-start);
  z-index: var(--z-line);
  display: flex;
  justify-content: flex-end;
  pointer-events: none;

  > * {
    pointer-events: auto;
    ${noPageDrag}
  }
`;

/** Filled, unlike the suggested replies: the text scrolls under it. */
export const Button = styled.button`
  display: flex;
  align-items: center;
  gap: 1ch;
  min-height: var(--target);
  padding: 0 14px;
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);
  ${fullColors}
`;

export const UnseenCell = styled.i`
  width: var(--cell-small);
  height: var(--cell-small);
  background: var(--signal);

  @media (forced-colors: active) {
    forced-color-adjust: none;
  }
`;
