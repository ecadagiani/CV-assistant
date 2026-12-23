import styled from 'styled-components';

import { BORDER_RADIUS, FONT_SIZE, FONT_WEIGHT, GUTTER, SHADOWS } from 'src/styles';
import { buttonStyle } from 'src/styles/base/button';
import { colors } from 'src/styles/colors';

export const AlertButtonConfirm = styled.button`
  ${buttonStyle}
  font-weight: ${FONT_WEIGHT.regular};
  border-radius: ${BORDER_RADIUS.small};
  font-size: ${FONT_SIZE.medium};
  padding: calc(${GUTTER} / 2) ${GUTTER};
  background-color: ${colors.blue};
  color: ${colors.system.textBackground};

  &:hover {
    box-shadow: ${SHADOWS.small};
  }
`;
