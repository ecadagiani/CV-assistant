import { css } from 'styled-components';

/** For what a sheet of paper cannot use: a button, the help to read a drawing. */
export const notOnPaper = css`
  @media print {
    display: none;
  }
`;
