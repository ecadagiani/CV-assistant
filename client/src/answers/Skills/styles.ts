import styled, { css, keyframes } from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';
import { notOnPaper } from 'src/styles/print';
import { unselectable } from 'src/styles/unselectable';
import GlyphButton from 'src/ui/GlyphButton';

/** Over the title line of the front card, not in it: the buttons keep their place and focus when the card leaves. */
export const Turns = styled.div`
  position: absolute;
  z-index: var(--z-line);
  top: 1px;
  right: calc(2 * var(--edge) + 1px);
  display: flex;
  align-items: center;
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);

  ${notOnPaper}
`;

export const TurnButton = styled(GlyphButton)`
  height: 3.1875rem;
`;

export const Count = styled.span`
  position: relative; /* for its hidden text */
  min-width: 4ch;
  text-align: center;
`;

/** Three cards show: the front one, and the edges of two others behind it. */
export const Deck = styled.section<{ $isDragging: boolean }>`
  /* from a skill to the next one, and its box: three columns fit in a card, which is 14px narrower than the deck */
  --column-width: min(var(--widest-column), (100cqw - 14px) / 3);
  --widest-column: 8rem;
  --row-height: 5.25rem;
  --box-width: min(var(--widest-box), var(--column-width) - 4px);
  --widest-box: 6.5rem;
  --box-height: 3.75rem;

  /* from a card to the one behind it */
  --edge: 6px;

  container-type: inline-size;
  isolation: isolate;
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  width: min(27.875rem, 100%);
  color: var(--ink-1);
  cursor: ${({ $isDragging }) => ($isDragging ? 'grabbing' : 'auto')};
  ${unselectable}

  ${Turns} {
    opacity: ${({ $isDragging }) => ($isDragging ? 0 : 1)};
  }

  @media ${MEDIA.phone} {
    --widest-column: 6.75rem;
    --row-height: 4.75rem;
    --widest-box: 5.875rem;
    --box-height: 3.5rem;
  }
`;

export const Stack = styled.div`
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  margin: 0 calc(2 * var(--edge)) calc(2 * var(--edge)) 0;
  touch-action: pan-y pinch-zoom;

  /* one finger moves around a zoomed page, sideways too */
  :root[data-zoomed] & {
    touch-action: auto;
  }

  @media print {
    display: block;
  }
`;

const OUT = 'translateX(calc(-100% - 40px))';

const leave = keyframes`
  from {
    --content: visible;
    --z-card: 1;

    transform: translateX(var(--offset));
    visibility: visible;
  }

  to {
    --content: visible;
    --z-card: 1;

    transform: ${OUT};
    visibility: visible;
  }
`;

const come = keyframes`
  from {
    transform: ${OUT};
  }
`;

const MOTIONS = {
  // with the transition on, Safari would move the card to where it was, not to where it goes
  comes: css`
    animation: ${come} var(--d-card);
    transition: none;
  `,
  leaves: css`
    animation: ${leave} var(--d-card);
  `,
  none: undefined,
};

const NB_EDGES = 2;

type CardProps = {
  /** How many cards are in front of it. */
  $depth: number;
  /** It follows the pointer. */
  $isDragged: boolean;
  $motion: keyof typeof MOTIONS;
  /** True for the front card, and for the one behind it while the front one is dragged. */
  $showsContent: boolean;
};

/** All the cards share one cell of the grid, as tall as the tallest of them. */
export const Card = styled.article<CardProps>`
  --content: ${({ $showsContent }) => ($showsContent ? 'visible' : 'hidden')};

  /* a layer inside the stack, which is isolated from the page */
  --z-card: ${({ $depth }) => -$depth};

  position: relative;
  z-index: var(--z-card);
  grid-area: 1 / 1;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--ink-2);
  background: var(--panel);
  transform: translate(calc(${({ $depth }) => $depth} * var(--edge)), calc(${({ $depth }) => $depth} * var(--edge)));
  transition: transform var(--d-card);
  visibility: ${({ $depth }) => ($depth > NB_EDGES ? 'hidden' : 'visible')};

  > * {
    visibility: var(--content);
  }

  ${({ $isDragged }) =>
    $isDragged &&
    css`
      transform: translateX(var(--offset));
      transition: none;
    `}

  ${({ $motion }) => MOTIONS[$motion]}

  /* on paper, one under the other */
  @media print {
    --content: visible;

    margin-bottom: 0.75rem;
    transform: none;
    transition: none;
    animation: none;
    visibility: visible;
    break-inside: avoid;
  }
`;
