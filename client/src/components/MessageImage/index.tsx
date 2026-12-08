import React, { useEffect, useState } from 'react';

import type { ImageContent } from 'contract/payloads';

import DateMessagePopover from 'src/components/DateMessagePopover';
import { BubbleContainer } from 'src/components/MessageBubble/styles';
import { useComponentWidth } from 'src/hooks/useComponentSize';
import useMessageDate from 'src/hooks/useMessageDate';

import { Image, ImageBubble, ImageSkeleton } from './styles';

function MessageImage({ data, date, isOwn = false }: { data: ImageContent; date: Date; isOwn?: boolean | undefined }) {
  const { displayDate, toggleDate } = useMessageDate();
  const [isLoad, setIsLoad] = useState(false);
  const [rowRef, rowWidth] = useComponentWidth();

  const [skeletonSize, setSkeletonSize] = useState({
    height: data.height ?? 300,
    width: data.width ?? 500,
  });

  useEffect(() => {
    if (rowWidth) {
      setSkeletonSize((oldSize) => ({
        // If the image is larger than the row, scale the height to keep the aspect ratio
        height: oldSize.width > rowWidth ? (rowWidth / oldSize.width) * oldSize.height : oldSize.height,
        // Set the width to the row width if the image is larger
        width: oldSize.width > rowWidth ? rowWidth : oldSize.width,
      }));
    }
  }, [rowWidth]);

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

const MemoizedMessageImage = React.memo(MessageImage);
export default MemoizedMessageImage;
