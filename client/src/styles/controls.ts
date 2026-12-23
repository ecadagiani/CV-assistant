/** The states that every control of the page shares. */
import { css } from 'styled-components';

/** A control that explains why it does nothing carries aria-disabled: it keeps the focus, which `disabled` would lose. */
export const DISABLED = ":is(:disabled, [aria-disabled='true'])";
export const ENABLED = ":not(:disabled, [aria-disabled='true'])";

/** The text and its ground change places. */
export const invertedColors = css`
  background: var(--ink-1);
  color: var(--panel);

  /* on a text, the browser would draw the color of the page behind each letter, and hide it */
  @media (forced-colors: active) {
    --ink-1: Highlight;
    --ink-2: Highlight;
    --panel: HighlightText;

    forced-color-adjust: none;
  }
`;

/** Under the pointer, the colors of a control are inverted. */
export const hoverColors = css`
  border-color: var(--ink-1);
  ${invertedColors}
`;

/** The colors of a control that stands out: inverted at rest. Its ring is inside, and its signal is the one of this ground. */
export const fullColors = css`
  --signal: var(--signal-inverted);

  ${invertedColors}

  &:focus-visible {
    outline-offset: -4px;
  }

  @media (hover: hover) {
    &:hover {
      background: var(--ink-2);
    }
  }

  &:active {
    background: var(--ink-1);
  }

  @media (forced-colors: active) {
    --signal: HighlightText;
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

/** All of them, for a control that carries its colors itself. */
export const controlColors = css`
  @media (hover: hover) {
    &${ENABLED}:hover {
      ${hoverColors}
    }
  }

  &${ENABLED}:active {
    ${pressedColors}
  }

  &${DISABLED} {
    ${disabledColors}
    cursor: default;
  }
`;
