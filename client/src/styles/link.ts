import { css } from 'styled-components';

/** Low enough to clear the descenders of the letters. */
export const underline = css`
  text-decoration: underline 1px;
  text-underline-offset: 0.22em;
`;

const inverted = css`
  background: var(--ink);
  color: var(--ground);
  text-decoration-color: transparent;
`;

/** A link in a text, or a button that looks like one. */
export const linkStyle = css`
  color: inherit;
  ${underline}
  cursor: pointer;

  &:active {
    ${inverted}
  }

  @media (hover: hover) {
    &:hover {
      ${inverted}
    }
  }

  @media print {
    &[href^='http']::after {
      content: ' (' attr(href) ')';
      overflow-wrap: anywhere;
    }
  }
`;
