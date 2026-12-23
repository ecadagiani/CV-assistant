import { css } from 'styled-components';

/** No press and no copy of the page selects its text. Safari only reads the property with its prefix. */
export const unselectable = css`
  -webkit-user-select: none;
  user-select: none;
`;
