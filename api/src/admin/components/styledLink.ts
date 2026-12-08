import type { ButtonProps } from '@adminjs/design-system';

import { ButtonCSS } from '@adminjs/design-system';
import { styled } from '@adminjs/design-system/styled-components';
import { Link } from 'react-router-dom';

/** A router link that looks like a button of the design system. */
export const StyledLink = styled(Link)<Pick<ButtonProps, 'variant'>>`
  ${
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument -- the design system types ButtonCSS through an import that TypeScript cannot resolve
    ButtonCSS
  };
  padding-left: ${({ theme }) => theme.space.xs};
  padding-right: ${({ theme }) => theme.space.xs};
`;
