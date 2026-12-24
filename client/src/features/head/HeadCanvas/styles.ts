import styled from 'styled-components';

/** The page paints the wall until the engine sets data-activity, with its first image, which then fades in. */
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
