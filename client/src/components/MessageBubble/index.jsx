import PropTypes from 'prop-types';
import React from 'react';

import DateMessagePopover from 'src/components/DateMessagePopover';
import MessageLine from 'src/components/MessageLine';
import TextChat from 'src/components/TextChat';
import useMessageDate from 'src/hooks/useMessageDate';

import { Bubble, BubbleContainer } from './styles';

function MessageBubble({ date, isOwn = false, text }) {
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

MessageBubble.propTypes = {
  date: PropTypes.instanceOf(Date).isRequired,
  isOwn: PropTypes.bool,
  text: PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.shape({
      en: PropTypes.string,
      fr: PropTypes.string,
    }),
  ]).isRequired,
};

const MemoizedMessageBubble = React.memo(MessageBubble);
export default MemoizedMessageBubble;
