import styled, { css } from 'styled-components';

import { DISABLED, disabledColors, ENABLED, hoverColors, pressedColors } from 'src/styles/controls';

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

type Hideable = { $isHidden?: boolean };

const hide = ({ $isHidden }: Hideable) =>
  $isHidden &&
  css`
    visibility: hidden;
  `;

export const Picture = styled.img<Hideable>`
  ${pictureStyle}
  ${hide}
`;

export const Still = styled.canvas<Hideable>`
  ${pictureStyle}
  ${hide}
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
  text-decoration: underline;
  text-underline-offset: 0.22em;
`;

const barStyle = css`
  display: grid;
  place-items: center start;
  width: 100%;
  min-height: var(--target);
  padding: 0 16px;
  border: 0;
  border-top: 1px solid var(--rule);
  background: var(--panel);
  color: var(--ink-1);

  @media print {
    display: none;
  }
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

export const PlayButton = styled.button`
  ${barStyle}
  cursor: pointer;

  &:focus-visible {
    outline-offset: -3px;
  }

  @media (hover: hover) {
    &${ENABLED}:hover {
      ${hoverColors}
    }
  }

  &${ENABLED}:active {
    ${pressedColors}
  }

  &${DISABLED} {
    ${disabledColors}
    cursor: default;
  }
`;
