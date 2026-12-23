import styled, { css } from 'styled-components';

import { noteStyle } from 'src/styles/note';

/** Closer to its answer than two answers are to each other. */
export const Question = styled.div`
  margin-bottom: -8px;
  break-after: avoid;
`;

/** Beside the question where its longest line leaves the room, or else in the gap above it: its answer is just below. */
export const Time = styled.span`
  ${noteStyle}
  position: absolute;
  bottom: 100%;
  left: calc(var(--cell-small) + 10px);
  visibility: hidden;
  white-space: nowrap;
  font-weight: 400;
  line-height: 1rem;

  @container list (width >= 46rem) {
    inset: auto auto 3px calc(100% + 1ch);
  }
`;

const showTime = css`
  ${Time} {
    visibility: visible;
  }
`;

/** Quieter than its answer, behind one full cell. */
export const Title = styled.h2<{ $isTapped: boolean }>`
  position: relative;
  display: flex;
  width: fit-content;
  max-width: min(62ch, 100%);
  color: var(--ink-2);
  font-size: inherit;
  font-weight: 700;

  /* the lines of the visitor, and their long words in pieces. Not text-wrap: pretty, for which Safari breaks short lines */
  white-space: pre-line;
  overflow-wrap: anywhere;

  &::before {
    content: '';
    flex: none;
    width: var(--cell-small);
    height: var(--cell-small);
    margin: calc(0.5lh - var(--cell-small) / 2) 10px 0 0;
    background: currentcolor;
    forced-color-adjust: none;
  }

  @media (hover: hover) {
    &:hover {
      ${showTime}
    }
  }

  /* no pointer to stay over the question */
  @media (hover: none) {
    ${({ $isTapped }) => $isTapped && showTime}
  }
`;

/** What the visitor wrote to the person of the page, under its title. */
export const Sent = styled.div`
  max-width: 62ch;
  margin-bottom: 8px;
  padding-inline-start: calc(var(--cell-small) + 10px);
  color: var(--ink-2);
  font-size: var(--t-ui);
  line-height: 1.375rem;
  overflow-wrap: anywhere;
`;

export const SentText = styled.p`
  display: -webkit-box;
  overflow: hidden;
  margin-top: 6px;
  white-space: pre-line;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 6;
`;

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
