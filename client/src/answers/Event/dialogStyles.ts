import styled, { css } from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';
import { notOnPaper } from 'src/styles/print';

/** As wide as the dialog, where a text stops at the length of a comfortable line. */
export const Section = styled.section`
  max-width: none;

  @media ${MEDIA.phone} {
    --captures-per-row: 2;
  }
`;

export const Heading = styled.h3`
  font-size: inherit;
  font-weight: 700;
`;

export const OtherSkills = styled.p`
  color: var(--ink-2);
  font-size: var(--t-ui);
  line-height: var(--t-ui-text-line);
`;

const rowStyle = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 1ch;
  min-height: var(--target);
  padding: 0.25rem; /* the focus ring is inside the row */
`;

export const Row = styled.div`
  ${rowStyle}
`;

export const WorkShares = styled.ul`
  margin-top: 0.5rem;
  padding: 0;
  border-bottom: 1px solid var(--rule);
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);
  list-style: none;

  li {
    border-top: 1px solid var(--rule);
  }

  summary {
    ${rowStyle}
    cursor: pointer;
    list-style: none;

    &::-webkit-details-marker {
      display: none;
    }

    &:focus-visible {
      outline-offset: -2px;
    }

    @media (hover: hover) {
      &:hover {
        background: var(--active);
      }
    }
  }

  @media print {
    details::details-content {
      content-visibility: visible;
    }
  }
`;

export const ShareName = styled.span`
  flex: 1 1 10ch;
  font-weight: 700;
`;

/** Wraps under a name that leaves it no room. */
export const Amount = styled.span`
  display: flex;
  flex: none;
  align-items: center;
  margin-inline-start: auto;
`;

export const Percentage = styled.span`
  width: 5ch;
  text-align: end;
`;

/** Empty in a row without a text, where its width keeps the numbers aligned. */
export const FoldIcon = styled.span`
  --t-glyph: var(--t-ui);

  width: 3ch;
  text-align: end;

  details:not([open]) & > :last-child,
  details[open] & > :first-child {
    display: none;
  }

  ${notOnPaper}
`;

export const ShareText = styled.div`
  max-width: 62ch;
  padding: 0 0.25rem 0.875rem;
  color: var(--ink-2);
  line-height: var(--t-ui-text-line);
`;
