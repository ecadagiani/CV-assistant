import type { ComponentProps } from 'react';

import { useTranslation } from 'react-i18next';

import * as Styled from './styles';

type PlayButtonProps = { isPlaying: boolean } & Omit<ComponentProps<'button'>, 'children' | 'type'>;

/** Plays an animated picture, and stops it. */
function PlayButton({ isPlaying, ...props }: PlayButtonProps) {
  const { t } = useTranslation();
  return (
    <Styled.PlayButton {...props} type="button">
      {t(isPlaying ? 'Stop the animation' : 'Play the animation')}
    </Styled.PlayButton>
  );
}

export default PlayButton;
