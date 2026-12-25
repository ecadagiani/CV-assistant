import styled from 'styled-components';

/** Without `forced-color-adjust: none`, a full cell would look empty in forced colors. */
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
