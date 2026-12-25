/** The inside of a card. The deck sets its sizes, which are smaller on a phone. */
import styled, { css } from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';
import { hoverColors } from 'src/styles/controls';
import { noteStyle } from 'src/styles/note';
import { notOnPaper } from 'src/styles/print';

/** Its height and its right padding leave room for the turn buttons, which stand over it (`Turns` in `styles.ts`). */
export const Header = styled.header`
  display: grid;
  align-content: center;
  min-height: 3.25rem;
  padding: 0.25rem 8rem 0.25rem 1rem;
  border-bottom: 1px solid var(--rule);
`;

export const Title = styled.h3`
  font-size: inherit;
  font-weight: 700;
  line-height: 1.375rem;
  text-wrap: balance;
`;

export const Legend = styled.p`
  color: var(--ink-2);
  font-size: var(--t-small);
  line-height: 1.125rem;
`;

export const Grid = styled.div`
  position: relative;
  width: calc(var(--columns) * var(--column-width));
  height: calc((var(--rows) - 1) * var(--row-height) + var(--box-height));
  margin: 0.625rem auto;
`;

/** From the bottom of a box to the top of another one, corner to corner when they are not in the same column. */
export const Line = styled.svg<{ $isSlanted: boolean }>`
  position: absolute;
  top: calc(var(--row) * var(--row-height) + var(--box-height));
  height: calc(var(--down) * var(--row-height) - var(--box-height));
  overflow: visible;
  stroke: var(--ink-2);

  ${({ $isSlanted }) =>
    $isSlanted
      ? css`
          left: calc((var(--column) + 0.5) * var(--column-width) + var(--box-width) / 2);
          width: calc(var(--across) * var(--column-width) - var(--box-width));
        `
      : css`
          left: calc((var(--column) + 0.5) * var(--column-width));
          width: 1px;
        `}
`;

export const Box = styled.span<{ $isMain: boolean; $isPicked: boolean }>`
  position: relative;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  gap: 4px;
  place-items: center;
  justify-content: center; /* a word wider than the box sticks out equally on both sides */
  width: var(--box-width);
  height: var(--box-height);
  padding: 5px 2px 7px;
  border: 1px solid ${({ $isMain }) => ($isMain ? 'var(--ink-1)' : 'var(--ink-2)')};
  background: var(--panel);

  ${({ $isPicked }) => $isPicked && hoverColors}
`;

export const Skill = styled.button<{ $hasBack: boolean }>`
  position: absolute;
  top: calc(var(--row) * var(--row-height));
  left: calc(var(--column) * var(--column-width));
  display: grid;
  justify-items: center;
  width: var(--column-width);
  height: var(--box-height);

  &:focus-visible {
    outline: none;

    ${Box} {
      outline: 2px solid var(--signal);
      outline-offset: 2px;
    }
  }

  /* the edge of the skill behind this one, as for the cards */
  ${({ $hasBack }) =>
    $hasBack &&
    css`
      &::before {
        content: '';
        position: absolute;
        top: 4px;
        left: calc((var(--column-width) - var(--box-width)) / 2 + 4px);
        width: var(--box-width);
        height: var(--box-height);
        border: 1px solid var(--ink-2);
        background: var(--panel);
      }
    `}
`;

export const Name = styled.span`
  font-size: var(--t-ui);
  font-weight: 700;
  line-height: 1.13;
  text-align: center;
  text-wrap: balance;

  @media ${MEDIA.phone} {
    font-size: var(--t-small);
  }
`;

export const Readout = styled.div`
  display: grid;
  margin-top: auto;
  padding: 0.375rem 1rem;
  border-top: 1px solid var(--rule);
  ${noteStyle}

  > * {
    grid-area: 1 / 1;
    min-height: 2lh;
  }

  strong {
    color: var(--ink-1);
  }

  ${notOnPaper}
`;

/** Takes the space of a text without showing it. */
export const ReservedSpace = styled.span`
  visibility: hidden;

  &::after {
    content: attr(data-text);
  }
`;
