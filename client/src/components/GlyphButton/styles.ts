import styled from 'styled-components';

import { DISABLED, disabledColors, ENABLED, hoverColors, pressedColors } from 'src/styles/controls';
import { unselectable } from 'src/styles/unselectable';

/** Made for a bar, whose height it takes: its ring stays inside, clear of the edges of the bar. */
export const GlyphButton = styled.button`
  --t-glyph: var(--t-glyph-button);

  display: inline-grid;
  flex: none;
  place-items: center;
  min-width: var(--target);
  height: var(--bar);
  padding: 0;
  border: 0;
  background: none;
  color: var(--ink-1);
  cursor: pointer;
  ${unselectable}

  &:focus-visible {
    outline-offset: -4px;
  }

  @media (hover: hover) {
    &${ENABLED}:hover {
      ${hoverColors}
    }
  }

  &${ENABLED}:active {
    ${pressedColors}
  }

  &${DISABLED} {
    ${disabledColors}
    cursor: default;
  }
`;
