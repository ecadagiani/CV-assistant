import styled from 'styled-components';

import type { BarProps } from '../barStyles';

import { barStyle } from '../barStyles';

export const Bar = styled.div<BarProps>`
  ${barStyle}
  grid-template-columns: var(--button-width) minmax(0, 1fr);
  color: var(--ink-2);
  ${({ $isMenuOpen }) => !$isMenuOpen && 'border-color: var(--rule);'}
`;

export const Text = styled.p`
  padding: var(--line-space) 16px var(--line-space) 1ch;
  font-size: var(--t-ui);
  line-height: var(--t-field-line);
`;
