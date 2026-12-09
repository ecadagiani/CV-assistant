import { useState } from 'react';

import type { ImageContent } from '@cv-assistant/contract/payloads.ts';

import DateMessagePopover from 'src/components/DateMessagePopover';
import { BubbleContainer } from 'src/components/MessageBubble/styles';
import { useComponentWidth } from 'src/hooks/useComponentSize';
import useMessageDate from 'src/hooks/useMessageDate';

import { Image, ImageBubble, ImageSkeleton } from './styles';

function MessageImage({ data, date, isOwn = false }: { data: ImageContent; date: Date; isOwn?: boolean | undefined }) {
  const { displayDate, toggleDate } = useMessageDate();
  const [isLoad, setIsLoad] = useState(false);
  const [rowRef, rowWidth] = useComponentWidth();

  const width = data.width ?? 500;
  const height = data.height ?? 300;
  // If the image is larger than the row, the skeleton takes the row width and keeps the aspect ratio
  const skeletonSize =
    rowWidth && width > rowWidth ? { height: (rowWidth / width) * height, width: rowWidth } : { height, width };

  return (
    <BubbleContainer $isOwn={isOwn} ref={rowRef}>
      <ImageBubble onClick={toggleDate} style={!isLoad ? skeletonSize : {}}>
        {!isLoad && <ImageSkeleton />}
        <Image
          alt={data.alt}
          onLoad={() => {
            setIsLoad(true);
          }}
          src={data.src}
        />
      </ImageBubble>
      {displayDate && <DateMessagePopover date={date} />}
    </BubbleContainer>
  );
}

export default MessageImage;
