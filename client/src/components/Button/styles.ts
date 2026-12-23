import styled from 'styled-components';

import { DISABLED, disabledColors, ENABLED, hoverColors, pressedColors } from 'src/styles/controls';

/** As high as a finger needs, around a box that looks less high. */
export const Button = styled.button`
  display: inline-flex;
  align-items: stretch;
  min-height: var(--target);
  padding: 4px 0;
  border: 0;
  background: none;
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);
  text-align: start;
  cursor: pointer;

  &:focus-visible {
    outline-offset: -2px;
  }

  &${DISABLED} {
    cursor: default;
  }
`;

export const Box = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1ch;
  min-width: var(--target);
  padding: 7px 12px;
  border: 1px solid var(--ink-2);
  color: var(--ink-1);
  text-wrap: balance;

  @media (hover: hover) {
    ${Button}${ENABLED}:hover & {
      ${hoverColors}
    }
  }

  ${Button}${ENABLED}:active & {
    ${pressedColors}
  }

  ${Button}${DISABLED} & {
    ${disabledColors}
  }
`;
