import styled from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';

export const Title = styled.div`
  color: var(--ink-1);
  text-wrap: balance;
`;

export const Name = styled.h1`
  font-size: var(--t-name);
  font-weight: 700;
  line-height: var(--t-name-line);
`;

export const Lines = styled.div`
  /* room for two lines, which take one row each when the column is wide enough */
  min-height: 2lh;
  margin-top: 0.875rem;

  p + p {
    color: var(--ink-2);
  }

  @media ${MEDIA.stacked}, ${MEDIA.short} {
    margin-top: 0.375rem;
  }

  @container list (width < 46rem) {
    min-height: 4lh;
  }

  @media ${MEDIA.phone} {
    margin-top: 0.25rem;
  }
`;
