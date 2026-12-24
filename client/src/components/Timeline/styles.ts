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

/** Not on paper, where no page can end in the middle of a drawing: the items alone tell their dates. */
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

/** Around the middle of the first square of the year. */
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

/** Under the squares, where some time without any event is skipped. */
export const Skip = styled.span`
  position: absolute;
  left: calc(100% - 3px);
  line-height: 28px;
`;

export const Months = styled.div`
  position: relative;
`;

/** Behind what the visitor is on. By the opacity, which also shows in the colors that the visitor forces. */
const fadedStyle = css<{ $isFaded: boolean }>`
  opacity: ${({ $isFaded }) => ($isFaded ? 0.3 : 1)};
`;

export const Month = styled.i<{ $isFaded: boolean; $level: Level }>`
  position: absolute;
  ${fadedStyle}
  ${levelStyle}
`;

/** Over the current month of an event that goes on. */
export const FadingMonth = styled.i<{ $isFaded: boolean }>`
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
  --event-lines: 2;
  --event-skills: nowrap;

  position: relative;
  flex: 1;
  min-width: 0;
  padding: 0;
  list-style: none;

  /* without its height, which is the one of the squares */
  @media print {
    display: contents;
  }
`;

export const Place = styled.li`
  position: absolute;
  inset-inline: 0;

  @media print {
    position: static;
    margin-bottom: 0.75rem;
    break-inside: avoid;
  }
`;
