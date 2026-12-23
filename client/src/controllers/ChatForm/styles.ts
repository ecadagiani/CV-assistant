import styled, { css } from 'styled-components';

/** The forms have light colors of their own, whatever the theme. */
export const LightForm = styled.div<{ $isContact: boolean }>`
  --ink: var(--ink-1);

  color: var(--ink);
  color-scheme: light;

  /* the contact form is higher than a phone in landscape: it scrolls, under the top line */
  ${({ $isContact }) =>
    $isContact &&
    css`
      max-height: calc(var(--page-height) - 3.5rem - var(--foot-bottom));
      overflow-y: auto;
    `}
`;
