import styled from 'styled-components';

/** Painted with the sky color, which shows through the transparent lamp. */
export const SceneContainer = styled.div<{ $backgroundColor: string }>`
  width: 100%;
  height: 100%;
  position: fixed;
  overflow: hidden;
  z-index: -1;
  background-color: ${({ $backgroundColor }) => $backgroundColor};

  /* the lamp draws nothing then */
  @media (prefers-reduced-motion: reduce) {
    background-color: #f3f3f3;
  }
`;
