import styled from 'styled-components';

import { unselectable } from 'src/styles/unselectable';

/**
 * A text for the screen readers alone, that a copy of the page leaves out. Its parent has a position: without it, the
 * text would be placed, and would scroll, outside the box it belongs to.
 */
const HiddenText = styled.span`
  ${unselectable}
  position: absolute;
  overflow: hidden;
  width: 1px;
  height: 1px;
  white-space: nowrap;
  clip-path: inset(50%);
`;

export default HiddenText;
