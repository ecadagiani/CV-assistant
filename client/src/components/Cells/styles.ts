import styled from 'styled-components';

/** The colors of the text around. In forced colors, the browser would paint every background alike. */
export const Cells = styled.span`
  display: inline-flex;
  gap: var(--cell-gap);
  forced-color-adjust: none;
`;

export const Cell = styled.i<{ $isFull: boolean }>`
  width: var(--cell-small);
  height: var(--cell-small);
  border: 1px solid;
  background: ${({ $isFull }) => ($isFull ? 'currentcolor' : 'none')};
`;
