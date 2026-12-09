import styled from 'styled-components';

/** Painted with the sky color, so the page has it before the 3D scene draws its first frame. */
export const SceneContainer = styled.div<{ $backgroundColor: string }>`
  width: 100%;
  height: 100%;
  position: fixed;
  overflow: hidden;
  z-index: -1;
  background-color: ${({ $backgroundColor }) => $backgroundColor};

  @media (prefers-reduced-motion: reduce) {
    background-color: #f3f3f3;

    * {
      display: none;
    }
  }
`;
