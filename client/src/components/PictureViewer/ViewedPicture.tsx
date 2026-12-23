import type { SyntheticEvent } from 'react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isAnimated } from 'src/components/AnimatedImage/isAnimated';
import Waiting from 'src/components/Waiting';

import * as Styled from './styles';

/** The picture that the visitor looks at. Its style needs its real size, known once it is loaded. */
function ViewedPicture({ alt, src }: { alt: string; src: string }) {
  const { t } = useTranslation();
  const [hasFailed, setHasFailed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [size, setSize] = useState<{ height: number; width: number } | null>(null);

  if (hasFailed) {
    return (
      <Styled.Failure>
        <p>{t('The picture could not be loaded')}</p>
        <p>{alt}</p>
      </Styled.Failure>
    );
  }

  const pictureProps = {
    alt,
    onError: () => {
      setHasFailed(true);
    },
    onLoad: ({ currentTarget }: SyntheticEvent<HTMLImageElement>) => {
      setSize({ height: currentTarget.naturalHeight, width: currentTarget.naturalWidth });
    },
    src,
    style: size ? { '--height': size.height, '--width': size.width } : undefined,
  };
  return (
    <>
      {!size && (
        <Styled.Loading>
          <Waiting />
        </Styled.Loading>
      )}
      {isAnimated(src) ? (
        <>
          <Styled.AnimatedPicture {...pictureProps} isPlaying={isPlaying} />
          <Styled.PlayButton
            disabled={!size}
            isPlaying={isPlaying}
            onClick={() => {
              setIsPlaying(!isPlaying);
            }}
          />
        </>
      ) : (
        <Styled.Picture {...pictureProps} />
      )}
    </>
  );
}

export default ViewedPicture;
