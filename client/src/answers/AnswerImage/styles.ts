import styled from 'styled-components';

import { hoverColors } from 'src/styles/controls';
import { underline } from 'src/styles/link';
import PlayableImage from 'src/ui/PlayableImage';
import { barStyle } from 'src/ui/PlayableImage/styles';

export const PictureButton = styled.button<{ $isFailed: boolean }>`
  display: block;
  width: 100%;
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

/** Cuts a picture that is too tall. The keyboard of a phone does not change svh: the frame keeps its size. */
export const Window = styled.span<{ $isLoading: boolean }>`
  position: relative;
  display: block;
  overflow: hidden;
  max-height: min(560px, 70svh);
  background: ${({ $isLoading }) => ($isLoading ? 'var(--active)' : 'none')};
`;

/** As tall as the whole picture, and at least as tall as the message of a failure. */
export const ReservedSpace = styled.span<{ $isLoaded: boolean }>`
  position: relative;
  display: block;
  width: 100%; /* without it, the min-height would widen the space of a wide picture, through its ratio */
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

export const Picture = styled(PlayableImage)`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: inherit;
  object-position: inherit;

  /* some pictures are dark drawings on a transparent background */
  background: var(--panel);
  color-scheme: light;
`;

/** In the middle of the frame, while the picture loads or after it failed. */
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

/** Says that the picture is cut, over its bottom: the frame keeps its size. */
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
