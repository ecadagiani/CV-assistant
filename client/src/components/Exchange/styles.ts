import styled from 'styled-components';

export const Exchange = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--gap-block);
  color: var(--ink);

  &:not(:last-of-type) {
    --ink: var(--ink-2);

    &:hover,
    &:focus-within {
      --ink: var(--ink-1);
    }
  }
`;
