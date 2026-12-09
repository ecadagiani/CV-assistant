import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

import DateMessagePopover from 'src/components/DateMessagePopover';
import MessageLine from 'src/components/MessageLine';
import TextChat from 'src/components/TextChat';
import useMessageDate from 'src/hooks/useMessageDate';

import { Bubble, BubbleContainer } from './styles';

type MessageBubbleProps = {
  date: Date;
  isOwn?: boolean | undefined;
  text: LocalizedText;
};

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

export default MessageBubble;
