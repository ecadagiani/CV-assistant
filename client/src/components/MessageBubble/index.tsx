import React from 'react';

import type { LocalizedText } from 'contract/payloads';

import DateMessagePopover from 'src/components/DateMessagePopover';
import MessageLine from 'src/components/MessageLine';
import TextChat from 'src/components/TextChat';
import useMessageDate from 'src/hooks/useMessageDate';

import { Bubble, BubbleContainer } from './styles';

interface MessageBubbleProps {
  date: Date;
  isOwn?: boolean | undefined;
  text: LocalizedText;
}

function MessageBubble({ date, isOwn = false, text }: MessageBubbleProps) {
  const { displayDate, toggleDate } = useMessageDate();

  return (
    <MessageLine>
      <BubbleContainer $isOwn={isOwn}>
        <Bubble onClick={toggleDate}>
          <TextChat text={text} />
        </Bubble>
        {displayDate && <DateMessagePopover date={date} />}
      </BubbleContainer>
    </MessageLine>
  );
}

const MemoizedMessageBubble = React.memo(MessageBubble);
export default MemoizedMessageBubble;
