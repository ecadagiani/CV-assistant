import { css } from 'styled-components';

/** For what is of no use on paper, such as a button. */
export const notOnPaper = css`
  @media print {
    display: none;
  }
`;
