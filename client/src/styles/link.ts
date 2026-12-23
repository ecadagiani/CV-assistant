import { css } from 'styled-components';

const inverted = css`
  background: var(--ink);
  color: var(--room);
  text-decoration-color: transparent;
`;

/** A link in a text, or a button that reads as one. It takes the ink of its block, and inverts it under the pointer. */
export const linkStyle = css`
  color: inherit;
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 0.22em;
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
