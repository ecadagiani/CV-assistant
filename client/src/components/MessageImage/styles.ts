import styled from 'styled-components';

import { bubbleOpaqueStyle } from 'src/styles/base/bubble';

export const ImageBubble = styled.button`
  ${bubbleOpaqueStyle}
  position: relative;
  max-width: 100%;
  padding: 0;
  border: 0;
  cursor: zoom-in;
  overflow: hidden;
`;

export const Image = styled.img`
  object-fit: contain;
`;

export const ImageSkeleton = styled.div`
  position: absolute;
  height: 100%;
  width: 100%;
  backdrop-filter: blur(10px);
  background: hsl(0deg 0% 92% / 80%);
  background: linear-gradient(
    110deg,
    hsl(0deg 0% 92% / 80%) 8%,
    hsl(0deg 0% 96% / 80%) 18%,
    hsl(0deg 0% 92% / 80%) 33%
  );
  background-size: 200% 100%;
  animation: 2s shine linear infinite;

  @keyframes shine {
    to {
      background-position-x: -200%;
    }
  }

  @media (prefers-reduced-transparency: reduce) {
    background: hsl(0deg 0% 92% / 100%);
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
