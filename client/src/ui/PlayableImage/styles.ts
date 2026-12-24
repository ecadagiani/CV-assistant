import styled, { css } from 'styled-components';

import { controlColors } from 'src/styles/controls';
import { notOnPaper } from 'src/styles/print';

type Playable = { $isPlaying: boolean };

/** Transparent rather than hidden: a screen reader still reads its name while the first frame shows. */
export const Image = styled.img<Playable>`
  ${({ $isPlaying }) => !$isPlaying && 'opacity: 0;'}
`;

export const FirstFrame = styled.canvas<Playable>`
  ${({ $isPlaying }) => $isPlaying && 'visibility: hidden;'}
`;

/** A bar at the bottom of a picture, which says what a press does. */
export const barStyle = css`
  display: grid;
  place-items: center start;
  width: 100%;
  min-height: var(--target);
  padding: 0 16px;
  border-top: 1px solid var(--rule);
  background: var(--panel);
  color: var(--ink-1);
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);

  ${notOnPaper}
`;

export const PlayButton = styled.button`
  ${barStyle}

  &:focus-visible {
    outline-offset: -3px;
  }

  ${controlColors}
`;
