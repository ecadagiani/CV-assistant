import styled, { css } from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';
import { linkStyle } from 'src/styles/link';
import { noteStyle } from 'src/styles/note';
import { notOnPaper } from 'src/styles/print';

export const Card = styled.article<{ $canOpen: boolean }>`
  padding: 0.75rem 1rem 0.875rem;
  border: 1px solid var(--rule);
  background: var(--panel);
  color: var(--ink-1);

  ${({ $canOpen }) =>
    $canOpen &&
    css`
      cursor: pointer;

      &:focus-within {
        border-color: var(--ink-1);
      }

      @media (hover: hover) {
        &:hover {
          border-color: var(--ink-1);
        }
      }
    `}

  @media ${MEDIA.phone} {
    padding: 0.625rem 0.75rem 0.75rem;
  }
`;

export const Period = styled.p`
  ${noteStyle}
`;

export const Title = styled.h3`
  font-size: inherit;
  font-weight: 700;
  line-height: 1.5rem;
`;

export const Text = styled.p<{ $isCompact: boolean }>`
  display: -webkit-box;
  overflow: hidden;
  font-size: var(--t-ui);
  line-height: var(--t-ui-text-line);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: ${({ $isCompact }) => ($isCompact ? 2 : 5)};
  text-wrap: pretty;

  /* whole: on paper, nothing opens the rest */
  @media print {
    display: block;
  }
`;

export const Site = styled.p`
  font-size: var(--t-ui);
  line-height: var(--t-ui-text-line);
`;

/** As high as the letters of the name before it. */
export const ExternalSign = styled.span`
  --t-glyph: 1em;

  margin-inline-start: 0.5ch;
`;

/** The skills, and the button on their last line. */
export const End = styled.div`
  display: flex;
  align-items: last baseline;
  gap: 2ch;
  margin-top: 0.375rem;
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);

  @media ${MEDIA.phone} {
    font-size: var(--t-small);
    line-height: var(--t-small-line);
  }
`;

export const Skills = styled.p<{ $isCompact: boolean }>`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--ink-2);
  text-overflow: ellipsis;
  white-space: ${({ $isCompact }) => ($isCompact ? 'nowrap' : 'normal')};

  @media print {
    white-space: normal;
  }
`;

export const ReadMore = styled.button`
  ${linkStyle}
  flex: none;

  ${notOnPaper}
`;
