import styled, { css } from 'styled-components';

import AnimatedImage from 'src/components/AnimatedImage';
import { barStyle } from 'src/components/AnimatedImage/styles';
import { hoverColors } from 'src/styles/controls';
import { underline } from 'src/styles/link';

export const PictureButton = styled.button<{ $isFailed: boolean }>`
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  cursor: ${({ $isFailed }) => ($isFailed ? 'pointer' : 'zoom-in')};
`;

export const Frame = styled.div`
  max-width: 440px;
  border: 1px solid var(--rule);
  background: var(--panel);
  color: var(--ink-1);
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);

  @media (hover: hover) {
    &:has(> ${PictureButton}:hover) {
      border-color: var(--ink-1);
    }
  }
`;

/** Shows the top of a picture that is too high. The keyboard of a phone does not change svh: the frame keeps its size. */
export const Window = styled.span<{ $isLoading: boolean }>`
  position: relative;
  display: block;
  overflow: hidden;
  max-height: min(560px, 70svh);
  background: ${({ $isLoading }) => ($isLoading ? 'var(--active)' : 'none')};
`;

/**
 * The room of the whole picture, and at least the one of the text of a failure. It says how the picture fills it, since it
 * knows whether it has the shape of the picture.
 */
export const Room = styled.span<{ $isLoaded: boolean }>`
  position: relative;
  display: block;
  width: 100%; /* or the least height would widen a wide picture, by its ratio */
  min-height: 7.5rem;
  object-fit: contain;
  visibility: ${({ $isLoaded }) => ($isLoaded ? 'visible' : 'hidden')};

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--picture-shade);
  }
`;

const pictureStyle = css`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: inherit;
  object-position: inherit;

  /* some pictures are dark signs on a transparent ground */
  background: var(--panel);
  color-scheme: light;
`;

export const Picture = styled.img`
  ${pictureStyle}
`;

export const AnimatedPicture = styled(AnimatedImage)`
  ${pictureStyle}
`;

/** What stands in the frame without the picture. */
export const Center = styled.span`
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  gap: 4px;
  padding: 0 16px;
  text-align: start;
`;

export const Alt = styled.span`
  color: var(--ink-2);
`;

export const Retry = styled.span`
  ${underline}
`;

/** Over the bottom of the picture that it says to be cut: the frame has the same size without it. */
export const CutBar = styled.span`
  ${barStyle}
  position: absolute;
  inset: auto 0 0;

  @media (hover: hover) {
    ${PictureButton}:hover & {
      ${hoverColors}
    }
  }
`;
