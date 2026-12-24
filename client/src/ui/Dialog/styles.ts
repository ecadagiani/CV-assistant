import styled, { css, keyframes } from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';
import { noteStyle } from 'src/styles/note';
import { notOnPaper } from 'src/styles/print';
import GlyphButton from 'src/ui/GlyphButton';

const drop = keyframes`
  from {
    clip-path: inset(0 0 100%);
  }

  to {
    clip-path: inset(0);
  }
`;

/** The whole window, minus the notch of a phone. */
export const wholeWindow = css`
  width: 100%;
  height: 100dvh;
  max-height: none;
  padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  border: 0;
`;

// every prop goes to the <dialog>: styled-components does not know `closedby`, and would warn about it
export const Frame = styled.dialog.withConfig({ shouldForwardProp: () => true })`
  flex-direction: column;
  width: min(100% - 4rem, 40rem);
  max-width: none;
  max-height: calc(100dvh - 4rem);
  margin: auto;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--ink-1);
  background: var(--panel);
  color: var(--ink-1);
  animation: ${drop} var(--d-dialog);

  &[open] {
    display: flex;
  }

  &::backdrop {
    background: var(--scrim);
  }

  @media ${MEDIA.phone} {
    ${wholeWindow}
  }

  /* on paper, the last open one alone, under the top line of the page and as long as its text */
  @media print {
    position: absolute;
    inset: calc(var(--target) + 1rem) 0 auto;
    width: auto;
    height: auto;
    max-height: none;
    margin: 0;
    overflow: visible;
    border: 0;

    &::backdrop,
    &:has(~ [open]) {
      display: none;
    }
  }
`;

/** Not a <header>: right in the body, a screen reader would take it for a second banner of the page. */
export const Header = styled.div`
  display: flex;
  flex: none;
  align-items: start;
  border-bottom: 1px solid var(--rule);
`;

/** A square as high as the bar. */
export const CloseButton = styled(GlyphButton)`
  width: var(--bar);

  ${notOnPaper}
`;

export const Heading = styled.div`
  flex: 1;
  min-width: 0;
  padding: 1rem 0 0.75rem 1.5rem;

  @media ${MEDIA.phone} {
    padding-inline-start: 1rem;
  }
`;

export const Title = styled.h2`
  font-size: var(--t-title);
  font-weight: 700;
  line-height: var(--t-title-line);
  text-wrap: balance;
`;

export const Subtitle = styled.p`
  ${noteStyle}
`;

export const Body = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
  padding: 1.25rem 1.5rem 1.75rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  font-size: var(--t-body);
  line-height: var(--t-body-line);
  text-wrap: pretty;

  &:focus-visible {
    outline-offset: -4px;
  }

  /* a readable line length; :where lets a child choose its own */
  > :where(*) {
    max-width: 62ch;
  }

  @media ${MEDIA.phone} {
    padding: 1rem 1rem 2rem;
  }
`;
