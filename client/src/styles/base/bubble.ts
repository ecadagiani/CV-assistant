import { css } from 'styled-components';

import { BORDER_RADIUS, GUTTER, SHADOWS } from '..';
import { colors } from '../colors';

export const bubbleStyle = css`
  padding: ${GUTTER};
  min-height: 2em;
  border-radius: ${BORDER_RADIUS.medium};
`;

export const bubbleOpaqueStyle = css`
  ${bubbleStyle}

  background-color: ${colors.system.bubble};
  box-shadow: ${SHADOWS.small};
`;
