import { css } from 'styled-components';

/** Safari only reads the property with its prefix. */
export const unselectable = css`
  -webkit-user-select: none;
  user-select: none;
`;
