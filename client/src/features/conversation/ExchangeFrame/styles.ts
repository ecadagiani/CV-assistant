import styled, { css } from 'styled-components';

export const ExchangeFrame = styled.section<{ $isOpening: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--gap-block);
  color: var(--ink);

  /* the greeting is as wide as the name above it */
  ${({ $isOpening }) =>
    $isOpening &&
    css`
      --text-width: none;
    `}

  /* the first conversation has no start line, and can have no greeting: its empty exchange takes no gap */
  &:empty + & {
    margin-top: calc(-1 * var(--gap-exchange));
  }

  @media not print {
    &:not(:last-of-type) {
      --ink: var(--ink-2);

      &:hover,
      &:focus-within {
        --ink: var(--ink-1);
      }
    }
  }
`;
