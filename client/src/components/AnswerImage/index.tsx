import type { MouseEvent } from 'react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ImageContent } from '@cv-assistant/contract/payloads.ts';

import { isAnimated } from 'src/components/AnimatedImage/isAnimated';
import PlayButton from 'src/components/AnimatedImage/PlayButton';
import { focusOpener } from 'src/components/Dialog/focusOpener';
import PictureViewer from 'src/components/PictureViewer';
import Waiting from 'src/components/Waiting';
import { useOverflow } from 'src/hooks/useOverflow';

import * as Styled from './styles';

/**
 * A picture in a frame that has its final size before it loads, so that nothing moves then. The same button opens it,
 * or loads it again when it failed: the keyboard keeps its place.
 */
function AnswerImage({ image: { alt, height, src, width } }: { image: ImageContent }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<'failed' | 'loaded' | 'loading'>('loading');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isEnlarged, setIsEnlarged] = useState(false);
  const [measureOverflow, isCut] = useOverflow();

  const canPlay = isAnimated(src);
  const hasFailed = status === 'failed';
  const pictureProps = {
    alt: '',
    onError: () => {
      setStatus('failed');
    },
    onLoad: () => {
      setStatus('loaded');
    },
    src,
  };

  const handleClick = ({ currentTarget }: MouseEvent<HTMLElement>) => {
    if (hasFailed) {
      setStatus('loading');
    } else {
      focusOpener(currentTarget);
      setIsEnlarged(true);
    }
  };

  return (
    <Styled.Frame>
      <Styled.PictureButton
        $isFailed={hasFailed}
        aria-label={hasFailed ? undefined : t(isCut ? 'see_whole_x' : 'enlarge_x', { alt })}
        onClick={handleClick}
        type="button"
      >
        <Styled.Window $isLoading={status === 'loading'}>
          <Styled.Room
            $isLoaded={status === 'loaded'}
            ref={measureOverflow}
            style={
              width && height
                ? { aspectRatio: `${width} / ${height}` }
                : { aspectRatio: '5 / 3', objectFit: 'cover', objectPosition: 'top' }
            }
          >
            {!hasFailed &&
              (canPlay ? (
                <Styled.AnimatedPicture {...pictureProps} isPlaying={isPlaying} />
              ) : (
                <Styled.Picture {...pictureProps} />
              ))}
          </Styled.Room>
          {status === 'loading' && (
            <Styled.Center>
              <Waiting />
            </Styled.Center>
          )}
          {hasFailed && (
            <Styled.Center>
              <span>{t('The picture could not be loaded')}</span>
              <Styled.Alt>{alt}</Styled.Alt>
              <Styled.Retry>{t('Try again')}</Styled.Retry>
            </Styled.Center>
          )}
          {isCut && !hasFailed && <Styled.CutBar>{t('See the whole picture')}</Styled.CutBar>}
        </Styled.Window>
      </Styled.PictureButton>
      {canPlay && (
        <PlayButton
          disabled={status !== 'loaded'}
          isPlaying={isPlaying}
          onClick={() => {
            setIsPlaying(!isPlaying);
          }}
        />
      )}
      {isEnlarged && (
        <PictureViewer
          initialIndex={0}
          onClose={() => {
            setIsEnlarged(false);
          }}
          pictures={[{ alt, src }]}
          title={alt}
        />
      )}
    </Styled.Frame>
  );
}

export default AnswerImage;
