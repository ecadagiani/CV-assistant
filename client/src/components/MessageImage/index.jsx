import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';

import DateMessagePopover from 'src/components/DateMessagePopover';
import { BubbleContainer } from 'src/components/MessageBubble/styles';
import { useComponentWidth } from 'src/hooks/useComponentSize';
import useMessageDate from 'src/hooks/useMessageDate';

import { Image, ImageBubble, ImageSkeleton } from './styles';

function MessageImage({ data, date, isOwn = false }) {
  const { displayDate, toggleDate } = useMessageDate();
  const [isLoad, setIsLoad] = useState(false);
  const [rowRef, rowWidth] = useComponentWidth();

  const [skeletonSize, setSkeletonSize] = useState({
    height: data?.height || 300,
    width: data?.width || 500,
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
        <Image alt={data?.alt} onLoad={() => setIsLoad(true)} src={data?.src} />
      </ImageBubble>
      {displayDate && <DateMessagePopover date={date} />}
    </BubbleContainer>
  );
}

MessageImage.propTypes = {
  data: PropTypes.shape({
    alt: PropTypes.string.isRequired,
    height: PropTypes.number,
    src: PropTypes.string.isRequired,
    width: PropTypes.number,
  }).isRequired,
  date: PropTypes.instanceOf(Date).isRequired,
  isOwn: PropTypes.bool,
};

const MemoizedMessageImage = React.memo(MessageImage);
export default MemoizedMessageImage;
