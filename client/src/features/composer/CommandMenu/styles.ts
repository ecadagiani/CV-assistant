import styled, { css, keyframes } from 'styled-components';

import { DISABLED, disabledColors, fullColors, invertedColors } from 'src/styles/controls';
import { noPageDragFromContent } from 'src/styles/noPageDrag';
import { unselectable } from 'src/styles/unselectable';
import GlyphButton from 'src/ui/GlyphButton';

import { barButtonStyle } from '../barStyles';

export const Button = styled(GlyphButton)`
  --t-glyph: var(--t-glyph-menu);

  ${barButtonStyle}

  font-weight: 700;

  &[aria-expanded='true'] {
    --t-glyph: var(--t-glyph-button);

    ${fullColors}
  }
`;

const unroll = keyframes`
  from {
    clip-path: inset(100% 0 0);
  }

  to {
    clip-path: inset(0);
  }
`;

/** Right above the bar, and as wide as its border. */
export const Panel = styled.div`
  position: absolute;
  inset: auto -1px 100%;
  z-index: var(--z-menu);
  max-height: calc(100cqh - 100% - var(--foot-bottom)); /* what the page leaves above the bar */
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--ink-1);
  background: var(--panel);
  color: var(--ink-1);
  font-size: var(--t-ui);
  line-height: 1.5rem;
  animation: ${unroll} var(--d-menu);

  > * {
    ${noPageDragFromContent}
  }
`;

/** The active row shows the focus instead. */
export const Menu = styled.div`
  &:focus-visible {
    outline: none;
  }
`;

const activeStyle = css`
  background: var(--active);

  /* the tokens then give every background the same color */
  @media (forced-colors: active) {
    outline: 2px solid Highlight;
    outline-offset: -2px;
  }
`;

export const Row = styled.div<{ $isActive: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1ch;
  min-height: 3rem;
  padding-inline: 20px 7px;
  cursor: pointer;
  ${unselectable}

  & + & {
    border-top: 1px solid var(--rule);
  }

  &${DISABLED} {
    ${disabledColors}
    cursor: default;
  }

  /* centered over the last choice of the other rows */
  > [aria-hidden]:last-child {
    width: 44px;
    text-align: center;
  }

  ${({ $isActive }) => $isActive && activeStyle}
`;

export const Reason = styled.span`
  padding-inline-end: 13px;
  font-size: var(--t-small);
  line-height: var(--t-small-line);
  text-align: end;
`;

export const Choices = styled.span`
  display: flex;
`;

export const Choice = styled.span<{ $isActive: boolean }>`
  display: grid;
  place-items: center;
  min-width: 44px;
  min-height: 47px;
  padding: 0 8px;
  color: var(--ink-2);

  @media (hover: hover) {
    &:hover {
      color: var(--ink-1);
    }
  }

  > span {
    padding: 3px 0;
    line-height: 1.25rem;
  }

  &[aria-checked='true'] > span {
    margin-inline: -5px;
    padding-inline: 5px;
    ${invertedColors}
  }

  ${({ $isActive }) =>
    $isActive &&
    css`
      > span {
        outline: 2px solid var(--signal);
        outline-offset: 2px;
      }
    `}
`;

export const Nothing = styled.p`
  color: var(--ink-2);

  &:not(:empty) {
    padding: 12px 20px;
  }
`;
