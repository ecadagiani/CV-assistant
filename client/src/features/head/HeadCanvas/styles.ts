import styled from 'styled-components';

/** The page paints the wall until the engine draws its first image and sets data-activity: the image then fades in. */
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
