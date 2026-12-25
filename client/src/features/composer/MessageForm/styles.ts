import styled, { css } from 'styled-components';

import { ENABLED, fullColors } from 'src/styles/controls';
import GlyphButton from 'src/ui/GlyphButton';
import TextArea from 'src/ui/TextArea';

import type { BarProps } from '../barStyles';

import { barButtonStyle, barStyle } from '../barStyles';

export const Bar = styled.form<BarProps>`
  ${barStyle}
  grid-template-columns: var(--button-width) auto minmax(0, 1fr) var(--button-width);

  @media (hover: hover) {
    &:hover {
      border-color: var(--ink-1);
    }
  }

  ${({ $isMenuOpen }) =>
    !$isMenuOpen &&
    css`
      &:has(textarea:focus) {
        border-color: var(--ink-1);
        outline: 1px solid var(--ink-1);
      }
    `}
`;

export const Prompt = styled.span`
  --t-glyph: 1em;

  display: flex;
  align-items: center;
  height: var(--inside);
  padding-inline: 1ch;
  color: var(--ink-2);

  ${Bar}:has(textarea:focus) & {
    color: var(--ink-1);
  }
`;

/**
 * At most six lines or 40 % of the page, and at least one line. Past that, the browser scrolls to the caret, which ends
 * 3 px above the bottom of its line: the scroll padding keeps the last line beside the buttons.
 */
export const Question = styled(TextArea)`
  max-height: max(var(--inside), min(6 * var(--t-field-line) + 2 * var(--line-space), 40cqh));
  padding: var(--line-space) 8px var(--line-space) 0;
  overflow-y: auto;
  overscroll-behavior: contain; /* past its last line, the finger would move the page: see noPageDrag.ts */
  scroll-padding-block: calc(var(--line-space) + 3px);
`;

export const SendButton = styled(GlyphButton)`
  ${barButtonStyle}

  &${ENABLED} {
    ${fullColors}
  }
`;
