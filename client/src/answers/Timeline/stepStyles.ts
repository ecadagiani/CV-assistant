import styled from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';
import { underline } from 'src/styles/link';
import { noteStyle } from 'src/styles/note';

/** The titles line up, as in a table. The line from the months ends on the border, which holds all the steps together. */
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

  /* a range wraps after its dash, "Dec 2020 –" then "Jan 2021", which leaves more width to the titles: 11ch for a date,
     and the rest for half of the gap and the padding of the line */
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
