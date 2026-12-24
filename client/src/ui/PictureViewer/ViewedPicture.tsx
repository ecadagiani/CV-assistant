import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isAnimated } from 'src/ui/PlayableImage/isAnimated';
import Waiting from 'src/ui/Waiting';

import * as Styled from './styles';

/** The picture in view. Its style needs its real size, known once it is loaded. */
function ViewedPicture({ alt, src }: { alt: string; src: string }) {
  const { t } = useTranslation();
  const [hasFailed, setHasFailed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [size, setSize] = useState<{ '--height': number; '--width': number }>();
  const canPlay = isAnimated(src);

  if (hasFailed) {
    return (
      <Styled.Failure>
        <p>{t('The picture could not be loaded')}</p>
        <p>{alt}</p>
      </Styled.Failure>
    );
  }

  return (
    <>
      {!size && (
        <Styled.Loading>
          <Waiting />
        </Styled.Loading>
      )}
      <Styled.Picture
        $canPlay={canPlay}
        alt={alt}
        isPlaying={isPlaying}
        onError={() => {
          setHasFailed(true);
        }}
        onLoad={({ currentTarget }) => {
          setSize({ '--height': currentTarget.naturalHeight, '--width': currentTarget.naturalWidth });
        }}
        src={src}
        style={size}
      />
      {canPlay && (
        <Styled.PlayButton
          disabled={!size}
          isPlaying={isPlaying}
          onClick={() => {
            setIsPlaying(!isPlaying);
          }}
        />
      )}
    </>
  );
}

export default ViewedPicture;
