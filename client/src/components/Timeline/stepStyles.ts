import styled from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';
import { underline } from 'src/styles/link';
import { noteStyle } from 'src/styles/note';

/**
 * The lines share the width of their dates: the titles start at the same place, as in a table. The border is where the
 * line from the months arrives, as on a card: it holds all the steps, not the first one alone.
 */
export const StepList = styled.ol`
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  padding: 0;
  border-inline-start: 1px solid var(--ink-2);
  font-size: var(--t-small);
  list-style: none;

  > li {
    display: grid;
    grid-template-columns: subgrid;
    grid-column: 1 / -1;
  }

  /* "Dec 2020 –" and "Jan 2021" take two lines there, and leave the width to the titles. One date holds in 11ch: the rest
     is half of the gap, and the padding of the line */
  @media ${MEDIA.phone} {
    grid-template-columns: fit-content(calc(12ch + 0.75rem)) minmax(0, 1fr);
  }

  @media print {
    border: 0;
  }
`;

export const StepButton = styled.button`
  display: grid;
  grid-template-columns: subgrid;
  grid-column: 1 / -1;
  column-gap: 2ch;
  align-content: center;
  align-items: baseline;
  min-height: var(--target);
  padding: 0.125rem 1rem;
  text-align: start;

  @media ${MEDIA.fine} {
    min-height: 1.75rem;
  }

  &:focus-visible {
    outline-offset: -2px;
  }

  &:active {
    background: var(--active);
  }

  @media (hover: hover) {
    &:hover {
      background: var(--active);
    }
  }

  @media ${MEDIA.phone} {
    column-gap: 1.5ch;
    min-height: var(--target);
    padding: 0.25rem 0.75rem;
  }
`;

export const StepDate = styled.span`
  ${noteStyle}
`;

export const StepTitle = styled.span`
  ${underline}
  color: var(--ink-1);
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);
  overflow-wrap: anywhere;
`;
