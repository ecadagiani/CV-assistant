import type { BoxProps } from '@adminjs/design-system';

import { Box, Text } from '@adminjs/design-system';
import { styled } from '@adminjs/design-system/styled-components';

// A prop given by the caller wins over these defaults
export const Card = styled(Box).attrs<Pick<BoxProps, 'boxShadow' | 'variant'>>(({ boxShadow, variant }) => ({
  boxShadow: boxShadow ?? 'card',
  variant: variant ?? 'container',
}))`
  display: ${({ flex }) => (flex ? 'flex' : 'block')};
  color: ${({ theme }) => theme.colors.grey100};
  height: 100%;
  text-decoration: none;
  border: 1px solid transparent;
  border-radius: ${({ theme }) => theme.space.md};
  transition: all 0.1s ease-in;

  &:hover {
    border: 1px solid ${({ theme }) => theme.colors.primary60};
    box-shadow: ${({ theme }) => theme.shadows.cardHover};
  }

  & .dsc-icon svg,
  .gh-icon svg {
    width: 64px;
    height: 64px;
  }
`;

export const NumberChart = styled(Text)`
  font-size: 40px !important;
  line-height: 40px !important;
  font-weight: bold !important;
`;
