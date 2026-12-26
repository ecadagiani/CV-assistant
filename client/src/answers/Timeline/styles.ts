import styled, { css } from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';
import { noteStyle } from 'src/styles/note';
import { notOnPaper } from 'src/styles/print';

import type { Level } from './monthLevels';

import { levelStyle } from './levelStyles';

export const Legend = styled.p`
  display: flex;
  flex-wrap: wrap;
  gap: 0 2ch;
  margin-bottom: 1rem;
  ${noteStyle}
  ${notOnPaper}
`;

export const LegendEntry = styled.span<{ $level: Level }>`
  display: inline-flex;
  gap: 1ch;
  align-items: center;

  &::before {
    content: '';
    width: var(--cell);
    height: var(--cell);
    ${levelStyle}
  }
`;

export const Board = styled.div`
  display: flex;

  @media print {
    display: block;
  }
`;

/** Left out on paper, where a page break would cut the drawing. The items tell their dates in words. */
export const Axis = styled.div`
  display: flex;
  flex: none;

  svg {
    max-width: none;
  }

  ${notOnPaper}
`;

export const Years = styled.div`
  position: relative;
  width: 2.375rem;
  color: var(--ink-2);

  @media ${MEDIA.phone} {
    width: 1.3125rem;
  }
`;

/** Its middle is at `top`. */
export const Year = styled.span`
  position: absolute;
  margin-top: -7px;
  font-size: var(--t-small);
  line-height: 14px;
`;

export const Century = styled.span`
  @media ${MEDIA.phone} {
    display: none;
  }
`;

/** In line with the squares, in the gap of a skipped time. */
export const Skip = styled.span`
  position: absolute;
  left: calc(100% - 3px);
  line-height: 28px;
`;

export const Months = styled.div`
  position: relative;
`;

/** An opacity shows in forced colors too, where another shade would not. */
const fadedStyle = css<{ $isFaded: boolean }>`
  opacity: ${({ $isFaded }) => ($isFaded ? 0.3 : 1)};
`;

export const Month = styled.i<{ $isFaded: boolean; $level: Level }>`
  position: absolute;
  ${fadedStyle}
  ${levelStyle}
`;

export const ThinningSquare = styled.i<{ $isFaded: boolean }>`
  position: absolute;
  ${fadedStyle}
  background: var(--ink-1);
  forced-color-adjust: none;
`;

export const Bracket = styled.path<{ $isFaded: boolean }>`
  ${fadedStyle}
  fill: none;
  stroke: var(--ink-2);
`;

export const Items = styled.ol`
  position: relative;
  flex: 1;
  min-width: 0;
  padding: 0;
  list-style: none;

  /* drops the height of the squares, which are not printed */
  @media print {
    display: contents;
  }
`;

export const Item = styled.li`
  position: absolute;
  inset-inline: 0;

  @media print {
    position: static;
    margin-bottom: 0.75rem;
    break-inside: avoid;
  }
`;
