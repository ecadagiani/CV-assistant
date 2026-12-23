import styled from 'styled-components';

/**
 * It covers the page, whose ground is the wall behind the head. The engine writes data-activity with its first image:
 * the head and its shadows fade in then, over a page that already has its text.
 */
export const Host = styled.div`
  position: absolute;
  inset: 0;
  z-index: var(--z-scene);
  opacity: 0;
  transition: opacity var(--d-veil);
  pointer-events: none;

  &[data-activity] {
    opacity: 1;
  }

  @media (forced-colors: active), print {
    display: none;
  }
`;
