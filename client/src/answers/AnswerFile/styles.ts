import styled from 'styled-components';

import { hoverColors, pressedColors } from 'src/styles/controls';

export const Name = styled.span`
  font-weight: 700;
  overflow-wrap: anywhere;
`;

export const Type = styled.span`
  color: var(--ink-2);
  font-size: var(--t-small);
`;

export const File = styled.a`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto var(--bar);
  align-items: center;
  gap: 0 2ch;
  max-width: 440px;
  min-height: var(--bar);
  padding-inline-start: 16px;
  border: 1px solid var(--ink-2);
  background: var(--panel);
  color: var(--ink);
  text-decoration: none;

  > :last-child {
    justify-self: center;
  }

  @media (hover: hover) {
    &:hover {
      ${hoverColors}

      ${Type} {
        color: inherit;
      }
    }
  }

  &:active {
    ${pressedColors}

    ${Type} {
      color: inherit;
    }
  }
`;
