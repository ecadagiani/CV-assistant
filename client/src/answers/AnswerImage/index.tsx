import type { CSSProperties, MouseEvent } from 'react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ImageContent } from '@cv-assistant/contract/payloads.ts';

import { useOverflow } from 'src/hooks/useOverflow';
import { useDialogState } from 'src/ui/Dialog/useDialogState';
import PictureViewer from 'src/ui/PictureViewer';
import { isAnimated } from 'src/ui/PlayableImage/isAnimated';
import PlayButton from 'src/ui/PlayableImage/PlayButton';
import Waiting from 'src/ui/Waiting';

import * as Styled from './styles';

/** The final room of the picture, so that nothing moves once it loads. Without a size, the picture fills it from its top. */
const getRoom = ({ height, width }: ImageContent): CSSProperties =>
  width && height
    ? { aspectRatio: `${width} / ${height}` }
    : { aspectRatio: '5 / 3', objectFit: 'cover', objectPosition: 'top' };

/** What stands for a picture that did not load: the button that holds it loads it again. */
function Failure({ alt }: { alt: string }) {
  const { t } = useTranslation();
  return (
    <Styled.Center>
      <span>{t('The picture could not be loaded')}</span>
      <Styled.Alt>{alt}</Styled.Alt>
      <Styled.Retry>{t('Try again')}</Styled.Retry>
    </Styled.Center>
  );
}

/** A picture in a frame, which a press enlarges. */
function AnswerImage({ image }: { image: ImageContent }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<'failed' | 'loaded' | 'loading'>('loading');
  const [isPlaying, setIsPlaying] = useState(false);
  const [measureOverflow, isCut] = useOverflow();
  const viewer = useDialogState();

  const { alt, src } = image;
  const hasFailed = status === 'failed';

  // one button for both: after a failure, the keyboard keeps its place
  const enlargeOrRetry = ({ currentTarget }: MouseEvent<HTMLElement>) => {
    if (hasFailed) setStatus('loading');
    else viewer.open(currentTarget);
  };

  return (
    <Styled.Frame>
      <Styled.PictureButton
        $isFailed={hasFailed}
        aria-label={hasFailed ? undefined : t(isCut ? 'see_whole_x' : 'enlarge_x', { alt })}
        onClick={enlargeOrRetry}
        type="button"
      >
        <Styled.Window $isLoading={status === 'loading'}>
          <Styled.Room $isLoaded={status === 'loaded'} ref={measureOverflow} style={getRoom(image)}>
            {!hasFailed && (
              <Styled.Picture
                alt=""
                isPlaying={isPlaying}
                onError={() => {
                  setStatus('failed');
                }}
                onLoad={() => {
                  setStatus('loaded');
                }}
                src={src}
              />
            )}
          </Styled.Room>
          {status === 'loading' && (
            <Styled.Center>
              <Waiting />
            </Styled.Center>
          )}
          {hasFailed && <Failure alt={alt} />}
          {isCut && !hasFailed && <Styled.CutBar>{t('See the whole picture')}</Styled.CutBar>}
        </Styled.Window>
      </Styled.PictureButton>
      {isAnimated(src) && (
        <PlayButton
          disabled={status !== 'loaded'}
          isPlaying={isPlaying}
          onClick={() => {
            setIsPlaying(!isPlaying);
          }}
        />
      )}
      {viewer.isOpen && <PictureViewer initialIndex={0} onClose={viewer.close} pictures={[{ alt, src }]} title={alt} />}
    </Styled.Frame>
  );
}

export default AnswerImage;
