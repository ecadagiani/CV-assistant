import styled from 'styled-components';

import { controlColors } from 'src/styles/controls';
import { unselectable } from 'src/styles/unselectable';

/** As tall as the bar that holds it, with its focus ring inside. */
export const GlyphButton = styled.button`
  --t-glyph: var(--t-glyph-button);

  display: inline-grid;
  flex: none;
  place-items: center;
  min-width: var(--target);
  height: var(--bar);
  color: var(--ink-1);
  ${unselectable}

  &:focus-visible {
    outline-offset: -4px;
  }

  ${controlColors}
`;
