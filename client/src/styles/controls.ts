/** The states that every control of the page shares. */
import { css } from 'styled-components';

/** A control that says why it is disabled uses aria-disabled: `disabled` would take it out of reach of the keyboard. */
export const DISABLED = ":is(:disabled, [aria-disabled='true'])";
export const ENABLED = ":not(:disabled, [aria-disabled='true'])";

export const invertedColors = css`
  background: var(--ink-1);
  color: var(--panel);

  /* or the browser would paint the color of the page behind each letter */
  @media (forced-colors: active) {
    --ink-1: Highlight;
    --ink-2: Highlight;
    --panel: HighlightText;

    forced-color-adjust: none;
  }
`;

export const hoverColors = css`
  border-color: var(--ink-1);
  ${invertedColors}
`;

/** For a control that stands out: inverted at rest, with its focus ring inside. */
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

  /* there, the tokens give every text the same color */
  @media (forced-colors: active) {
    border-color: GrayText;
    color: GrayText;
  }
`;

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
