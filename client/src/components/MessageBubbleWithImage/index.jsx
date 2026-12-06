import PropTypes from 'prop-types';
import React from 'react';

import DateMessagePopover from 'src/components/DateMessagePopover';
import { Bubble, BubbleContainer } from 'src/components/MessageBubble/styles';
import TextChat from 'src/components/TextChat';
import useMessageDate from 'src/hooks/useMessageDate';

import { Image, ImageContainer, MessageLineWithProfilPics } from './styles';

function MessageWithImage({ date, isOwn = false, picture, pictureAlt, text }) {
  const { displayDate, toggleDate } = useMessageDate();

  return (
    <MessageLineWithProfilPics $isOwn={isOwn}>
      <ImageContainer>
        <Image alt={pictureAlt} src={picture} />
      </ImageContainer>
      <BubbleContainer $isOwn={isOwn}>
        <Bubble onClick={toggleDate}>
          <TextChat text={text} />
        </Bubble>
        {displayDate && <DateMessagePopover date={date} />}
      </BubbleContainer>
    </MessageLineWithProfilPics>
  );
}

MessageWithImage.propTypes = {
  date: PropTypes.instanceOf(Date).isRequired,
  isOwn: PropTypes.bool,
  picture: PropTypes.string.isRequired,
  pictureAlt: PropTypes.string.isRequired,
  text: PropTypes.string.isRequired,
};

const MemoizedMessageWithImage = React.memo(MessageWithImage);
export default MemoizedMessageWithImage;
