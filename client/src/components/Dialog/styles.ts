import styled, { keyframes } from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';

const drop = keyframes`
  from {
    clip-path: inset(0 0 100%);
  }

  to {
    clip-path: inset(0);
  }
`;

export const Frame = styled.dialog`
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
    width: 100%;
    height: 100dvh;
    max-height: none;
    padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
    border: 0;
  }
`;

export const Header = styled.header`
  display: flex;
  flex: none;
  align-items: start;
  border-bottom: 1px solid var(--rule);

  /* the key that closes: as wide as the bar is high */
  > :last-child {
    width: var(--bar);
  }
`;

export const Title = styled.h2`
  flex: 1;
  min-width: 0;
  padding: 1rem 0 0.75rem 1.5rem;
  font-size: var(--t-title);
  font-weight: 700;
  line-height: var(--t-title-line);
  text-wrap: balance;

  @media ${MEDIA.phone} {
    padding-inline-start: 1rem;
  }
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

  > * {
    max-width: 62ch;
  }

  @media ${MEDIA.phone} {
    padding: 1rem 1rem 2rem;
  }
`;
