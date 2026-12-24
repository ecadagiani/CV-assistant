import styled from 'styled-components';

import Button from 'src/components/Button';
import { MEDIA } from 'src/styles/breakpoints';

export const Replies = styled.div<{ $isWaiting: boolean }>`
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  min-height: var(--target);
  margin-bottom: var(--foot-gap);
  ${({ $isWaiting }) => $isWaiting && 'visibility: hidden;'}

  /* one row that scrolls sideways, where two would take the place of the conversation */
  @media ${MEDIA.phone}, ${MEDIA.short} {
    flex-wrap: nowrap;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }

  /* it goes to the edges of the screen, which cut the last reply: there is more to see */
  @media ${MEDIA.phone} {
    margin-inline: calc(-1 * var(--inline-start)) calc(-1 * var(--inline-end));
    padding-inline: var(--inline-start) var(--inline-end);
    scroll-padding-inline: var(--inline-start) var(--inline-end);
  }

  :root[data-keyboard] & {
    display: none;
  }
`;

export const Reply = styled(Button)`
  max-width: 100%;

  @media ${MEDIA.phone}, ${MEDIA.short} {
    flex: none;
    max-width: 280px;
  }
`;
