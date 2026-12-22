import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ImageContent } from '@cv-assistant/contract/payloads.ts';

import { BubbleContainer } from 'src/components/MessageBubble/styles';
import PictureViewer from 'src/components/PictureViewer';

import { Image, ImageBubble, ImageSkeleton } from './styles';

function MessageImage({ data, isOwn = false }: { data: ImageContent; isOwn?: boolean | undefined }) {
  const { t } = useTranslation();
  const [isLoaded, setIsLoaded] = useState(false);
  const [isEnlarged, setIsEnlarged] = useState(false);

  // the room of the picture until it is there: as wide as it, or as the row when the row is narrower
  const { alt, height = 300, src, width = 500 } = data;
  const room = { aspectRatio: `${width} / ${height}`, width };

  return (
    <BubbleContainer $isOwn={isOwn}>
      <ImageBubble
        aria-label={t('enlarge_x', { alt })}
        onClick={() => {
          setIsEnlarged(true);
        }}
        style={isLoaded ? undefined : room}
        type="button"
      >
        {!isLoaded && <ImageSkeleton />}
        <Image
          alt={alt}
          onLoad={() => {
            setIsLoaded(true);
          }}
          src={src}
        />
      </ImageBubble>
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
    </BubbleContainer>
  );
}

export default MessageImage;
