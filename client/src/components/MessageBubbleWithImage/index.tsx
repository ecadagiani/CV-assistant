import React from 'react';

import type { LocalizedText } from 'contract/payloads';

import DateMessagePopover from 'src/components/DateMessagePopover';
import { Bubble, BubbleContainer } from 'src/components/MessageBubble/styles';
import TextChat from 'src/components/TextChat';
import useMessageDate from 'src/hooks/useMessageDate';

import { Image, ImageContainer, MessageLineWithProfilPics } from './styles';

interface MessageWithImageProps {
  date: Date;
  isOwn?: boolean | undefined;
  picture: string;
  pictureAlt: string;
  text: LocalizedText;
}

function MessageWithImage({ date, isOwn = false, picture, pictureAlt, text }: MessageWithImageProps) {
  const { displayDate, toggleDate } = useMessageDate();

  return (
    <MessageLineWithProfilPics>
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

const MemoizedMessageWithImage = React.memo(MessageWithImage);
export default MemoizedMessageWithImage;
