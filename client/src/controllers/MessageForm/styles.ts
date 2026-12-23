import styled, { css } from 'styled-components';

import GlyphButton from 'src/components/GlyphButton';
import TextArea from 'src/components/TextArea';
import { ENABLED, fullColors } from 'src/styles/controls';

type BarProps = { $isMenuOpen: boolean };

/**
 * The frame, as high as one line of text and its keys, which stand inside its border.
 * A phone in landscape with its keyboard open leaves 50 px to the page: the bar then takes them all but 2, which it
 * takes back from the foot of the page.
 */
const barStyle = css<BarProps>`
  --inside: calc(var(--bar) - 2px);
  --line-space: calc((var(--inside) - 1.5rem) / 2);

  /* its share of the page at most: with a large font on a phone, the keys would leave no room to the text */
  --key: min(var(--bar) - 1px, 17.5cqw);

  position: relative;
  display: grid;
  align-items: end;
  border: 1px solid ${({ $isMenuOpen }) => ($isMenuOpen ? 'var(--ink-1)' : 'var(--ink-2)')};
  background: var(--panel);

  @container page (height < 8rem) {
    --inside: 46px;

    margin-bottom: -6px;
  }
`;

export const Bar = styled.form<BarProps>`
  ${barStyle}
  grid-template-columns: var(--key) auto minmax(0, 1fr) var(--key);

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

const keyStyle = css`
  min-width: 0;
  height: var(--inside);
`;

export const MenuButton = styled(GlyphButton)`
  --t-glyph: var(--t-glyph-menu);

  ${keyStyle}

  font-weight: 700;

  &[aria-expanded='true'] {
    --t-glyph: var(--t-glyph-key);

    ${fullColors}
  }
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
 * Six lines at most, or 40 % of the page, but one line in any case. The keys stay at the bottom, beside the last one:
 * a longer text scrolls to its padding, 3 px under the caret, for its last line to stand there too.
 */
export const Question = styled(TextArea)`
  max-height: max(var(--inside), min(9rem + 2 * var(--line-space), 40cqh));
  padding: var(--line-space) 8px var(--line-space) 0;
  overflow-y: auto;
  scroll-padding-block: calc(var(--line-space) + 3px);
`;

export const SendKey = styled(GlyphButton)`
  ${keyStyle}

  &${ENABLED} {
    ${fullColors}
  }
`;

export const ReadOnlyBar = styled.div<BarProps>`
  ${barStyle}
  grid-template-columns: var(--key) minmax(0, 1fr);
  color: var(--ink-2);
  ${({ $isMenuOpen }) => !$isMenuOpen && 'border-color: var(--rule);'}
`;

export const ReadOnlyText = styled.p`
  padding: var(--line-space) 16px var(--line-space) 1ch;
  font-size: var(--t-ui);
  line-height: 1.5rem;
`;
