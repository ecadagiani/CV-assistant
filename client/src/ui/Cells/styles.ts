import styled from 'styled-components';

/** In the color of the text around. Without it, forced colors would paint a full cell as an empty one. */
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
