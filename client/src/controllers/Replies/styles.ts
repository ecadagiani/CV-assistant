import styled from 'styled-components';

import Button from 'src/components/Button';
import { MEDIA } from 'src/styles/breakpoints';

/** The row keeps its height while it is empty: the text above it does not move. */
export const Replies = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  min-height: var(--target);
  margin-bottom: var(--foot-gap);

  /* one row that goes to the edges of the screen, and scrolls sideways */
  @media ${MEDIA.phone} {
    flex-wrap: nowrap;
    align-items: stretch;
    margin-inline: calc(-1 * var(--inline-start)) calc(-1 * var(--inline-end));
    padding-inline: var(--inline-start) var(--inline-end);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }

  :root[data-keyboard] & {
    display: none;
  }
`;

export const Reply = styled(Button)`
  max-width: 100%;

  @media ${MEDIA.phone} {
    flex: none;
    max-width: 280px;
  }
`;
