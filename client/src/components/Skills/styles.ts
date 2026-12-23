import styled, { css, keyframes } from 'styled-components';

import GlyphButton from 'src/components/GlyphButton';
import { MEDIA } from 'src/styles/breakpoints';
import { notOnPaper } from 'src/styles/print';
import { unselectable } from 'src/styles/unselectable';

/** On the title line of the front card, over it: the buttons stay, with the focus, when the card leaves. */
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
  /* from a skill to the next one, and the box in it: three columns hold in what the edges of the cards leave */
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

    transform: translateX(var(--distance));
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
  // without the transition: Safari would aim at the place where it is, and not at the one where it ends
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
  $isPulled: boolean;
  $motion: keyof typeof MOTIONS;
  /** What is written on a card behind another one shows only while that one moves. */
  $showsContent: boolean;
};

/** All the cards are in the same cell of the grid, which has the height of the highest. */
export const Card = styled.article<CardProps>`
  --content: ${({ $showsContent }) => ($showsContent ? 'visible' : 'hidden')};

  /* a layer of the stack alone, which is isolated from the page */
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

  ${({ $isPulled }) =>
    $isPulled &&
    css`
      transform: translateX(var(--distance));
      transition: none;
    `}

  ${({ $motion }) => MOTIONS[$motion]}

  /* one under the other */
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
