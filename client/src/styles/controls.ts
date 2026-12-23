/** The states that every control of the page shares. */
import { css } from 'styled-components';

/** A control that explains why it does nothing carries aria-disabled: it keeps the focus, which `disabled` would lose. */
export const DISABLED = ":is(:disabled, [aria-disabled='true'])";
export const ENABLED = ":not(:disabled, [aria-disabled='true'])";

/** Under the pointer, the colors of a control are inverted. */
export const hoverColors = css`
  border-color: var(--ink-1);
  background: var(--ink-1);
  color: var(--panel);

  @media (forced-colors: active) {
    forced-color-adjust: none;
    background: Highlight;
    color: HighlightText;
  }
`;

export const pressedColors = css`
  border-color: var(--ink-2);
  background: var(--ink-2);
  color: var(--panel);
`;

export const disabledColors = css`
  border-color: var(--rule);
  color: var(--ink-2);

  /* where the tokens leave one color for every text */
  @media (forced-colors: active) {
    border-color: GrayText;
    color: GrayText;
  }
`;
