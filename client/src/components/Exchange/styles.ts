import styled, { css } from 'styled-components';

export const Exchange = styled.section<{ $isOpening: boolean }>`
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

  /* the opening of the first conversation shown draws no line, and can have no answer */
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
