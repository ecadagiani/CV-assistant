import styled, { css } from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';
import { linkStyle } from 'src/styles/link';

const smallText = css`
  font-size: var(--t-small);
  line-height: var(--t-small-line);
`;

export const Card = styled.article<{ $canOpen: boolean; $isShort: boolean }>`
  padding: ${({ $isShort }) => ($isShort ? '0.5625rem 1rem 0.6875rem' : '0.75rem 1rem 0.875rem')};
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
    padding: ${({ $isShort }) => ($isShort ? '0.5rem 0.75rem 0.625rem' : '0.625rem 0.75rem 0.75rem')};
  }
`;

export const Period = styled.p`
  ${smallText}
  color: var(--ink-2);
`;

export const Title = styled.h3`
  font-size: inherit;
  font-weight: 700;
  line-height: 1.5rem;
`;

export const TitleButton = styled.button`
  ${linkStyle}
  padding: 0;
  border: 0;
  background: none;
  font-weight: inherit;
  text-align: start;
`;

export const Text = styled.p`
  display: -webkit-box;
  overflow: hidden;
  font-size: var(--t-ui);
  line-height: 1.375rem;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: var(--event-lines, 5);
  text-wrap: pretty;

  /* whole: on paper, nothing opens the rest */
  @media print {
    display: block;
  }
`;

export const Site = styled.p`
  font-size: var(--t-ui);
  line-height: 1.375rem;
`;

export const Link = styled.a`
  --t-glyph: 1em;

  ${linkStyle}

  position: relative; /* for its hidden text */

  > * {
    margin-inline-start: 0.5ch;
  }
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
    ${smallText}
  }
`;

export const CardSkills = styled.p`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--ink-2);
  text-overflow: ellipsis;
  white-space: var(--event-skills, normal);

  @media print {
    white-space: normal;
  }
`;

export const ReadMore = styled.button`
  ${linkStyle}
  flex: none;
  padding: 0;
  border: 0;
  background: none;

  @media print {
    display: none;
  }
`;

export const Captures = styled.div<{ $isAlone: boolean }>`
  --shape: ${({ $isAlone }) => ($isAlone ? '16 / 9' : '16 / 10')};
  --shown-part: ${({ $isAlone }) => ($isAlone ? 'center' : 'top')};

  display: grid;
  grid-template-columns: repeat(${({ $isAlone }) => ($isAlone ? 1 : 'var(--captures-per-row, 3)')}, minmax(0, 1fr));
  gap: 0.5rem;
  margin-top: 0.75rem;

  + ${End} {
    margin-top: 0.75rem;
  }
`;

export const Thumbnail = styled.button`
  position: relative;
  aspect-ratio: var(--shape);
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--rule);
  background: var(--active);
  cursor: zoom-in;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: var(--shown-part);
  }

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--picture-shade);
  }

  @media (hover: hover) {
    &:hover {
      border-color: var(--ink-1);
    }
  }
`;

/** In the place of a capture that did not load: three short lines in the smallest thumbnail. */
export const Failure = styled.span`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 0 4px;
  color: var(--ink-1);
  font-size: var(--t-small);
  line-height: 1rem;
  text-wrap: balance;
`;

/** Over the last thumbnail: how many captures the card leaves out, that one included. */
export const LeftOut = styled.span`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--ground) 86%, transparent);
  color: var(--ink-1);
  font-size: var(--t-body);
  font-weight: 700;
`;
