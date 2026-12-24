import styled from 'styled-components';

import { unselectable } from 'src/styles/unselectable';

/**
 * A text for screen readers only, left out when the visitor copies the page. Its parent needs a `position`: without it,
 * the text would not scroll with the box around it.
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
