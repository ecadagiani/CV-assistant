/** What the question bar and the read-only bar have in common. */
import { css } from 'styled-components';

export type BarProps = { $isMenuOpen: boolean };

/**
 * The frame, as tall as one line of text and its buttons, which sit inside its border.
 * A phone in landscape with its keyboard open leaves 50 px to the page: the bar takes 48, two of them from the foot.
 */
export const barStyle = css<BarProps>`
  --inside: calc(var(--bar) - 2px);
  --line-space: calc((var(--inside) - var(--t-field-line)) / 2);

  /* a share of the page at most: with a large font on a phone, the buttons would leave no room to the text */
  --button-width: min(var(--bar) - 1px, 17.5cqw);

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

export const barButtonStyle = css`
  min-width: 0;
  height: var(--inside);
`;
