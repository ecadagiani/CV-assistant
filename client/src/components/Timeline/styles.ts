import styled from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';

import type { MonthCell } from './timelineItems';

/** The color of a square: a study one is hollow. */
const COLORS: Record<MonthCell['kind'], string> = { now: 'var(--signal)', study: 'var(--ink-1)', work: 'var(--ink-1)' };

export const Legend = styled.p`
  display: flex;
  flex-wrap: wrap;
  gap: 0 2ch;
  margin-bottom: 1rem;
  color: var(--ink-2);
  font-size: var(--t-small);
  line-height: var(--t-small-line);

  @media print {
    display: none;
  }
`;

export const LegendEntry = styled.span<{ $kind: MonthCell['kind'] }>`
  display: inline-flex;
  gap: 1ch;
  align-items: center;

  &::before {
    content: '';
    width: var(--cell);
    height: var(--cell);
    border: 1px solid ${({ $kind }) => COLORS[$kind]};
    background: ${({ $kind }) => ($kind === 'study' ? 'none' : COLORS[$kind])};
    forced-color-adjust: none;
  }
`;

export const Board = styled.div`
  display: flex;

  @media print {
    display: block;
  }
`;

/** Not on paper, where no page can end in the middle of a drawing: the cards alone tell their dates. */
export const Axis = styled.div`
  display: flex;
  flex: none;

  svg {
    max-width: none;
  }

  @media print {
    display: none;
  }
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

export const Line = styled.path`
  fill: none;
  stroke: var(--ink-2);
`;

export const Squares = styled.g<{ $isFaded: boolean }>`
  --faded: ${({ $isFaded }) => ($isFaded ? 0.3 : 1)};
  --faded-now: ${({ $isFaded }) => ($isFaded ? 0.4 : 1)};
`;

export const Square = styled.rect<{ $kind: MonthCell['kind'] }>`
  opacity: ${({ $kind }) => ($kind === 'now' ? 'var(--faded-now)' : 'var(--faded)')};
  fill: ${({ $kind }) => ($kind === 'study' ? 'none' : COLORS[$kind])};
  stroke: ${({ $kind }) => ($kind === 'study' ? COLORS[$kind] : 'none')};
`;

export const Cards = styled.ol`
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

/** A step in the detail of a group. */
export const Step = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75rem;
  text-wrap: pretty;
`;
