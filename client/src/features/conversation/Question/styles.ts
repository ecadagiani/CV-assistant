import styled, { css } from 'styled-components';

import { noteStyle } from 'src/styles/note';

/** Closer to its answer than two answers are to each other. */
export const Question = styled.div`
  margin-bottom: -8px;
  break-after: avoid;
`;

/** Beside the question where its longest line leaves room for it, else in the gap above. */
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

  /* keeps the lines of the visitor, and breaks their long words. With text-wrap: pretty, Safari breaks short lines */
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

  /* a finger cannot hover: a tap shows the time */
  @media (hover: none) {
    ${({ $isTapped }) => $isTapped && showTime}
  }
`;

/** The message of the contact form, under its title. */
export const Sent = styled.div`
  max-width: 62ch;
  margin-bottom: 8px;
  padding-inline-start: calc(var(--cell-small) + 10px);
  color: var(--ink-2);
  font-size: var(--t-ui);
  line-height: var(--t-ui-text-line);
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
