import styled from 'styled-components';

import { noteStyle } from 'src/styles/note';

export const Splitter = styled.div`
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 2ch;

  ${noteStyle}

  &::before,
  &::after {
    content: '';
    border-top: 1px solid var(--ink-2);
  }
`;
