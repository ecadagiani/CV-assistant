/* eslint-disable no-unused-vars */
import PropTypes from 'prop-types';
import React from 'react';

import { Bubble } from 'src/components/MessageBubble/styles';
import MessageLine from 'src/components/MessageLine';

import EventDescription from './EventDescription';
import EventSkillsBubble from './EventSkillsBubble';
import EventSlide from './EventSlide';
import * as Styled from './styles';

function MessageEvent({ date, event, isOwn = false }) {
  const start = new Date(event.start);
  const end = event.end ? new Date(event.end) : null;
  return (
    <MessageLine>
      <Styled.BubbleEventContainer $isOwn={isOwn}>
        <Bubble>
          <EventDescription
            end={end}
            skills={event.skills}
            start={start}
            text={event.text}
            title={event.title}
            withSkillsDetails={event.withSkillsDetails}
          />
        </Bubble>
      </Styled.BubbleEventContainer>
      {event.withSkillsDetails && (
        <Styled.BubbleEventContainer $isOwn={isOwn}>
          <Bubble>
            <EventSkillsBubble skills={event.skills} />
          </Bubble>
        </Styled.BubbleEventContainer>
      )}
      <Styled.BubbleEventContainer $isOwn={isOwn}>
        <EventSlide captures={event.captures} capturesOptions={event.capturesOptions} title={event.title} />
      </Styled.BubbleEventContainer>
    </MessageLine>
  );
}

MessageEvent.propTypes = {
  date: PropTypes.instanceOf(Date).isRequired,
  event: PropTypes.shape({
    captures: PropTypes.arrayOf(PropTypes.string),
    capturesOptions: PropTypes.object,
    end: PropTypes.string,
    id: PropTypes.string.isRequired,
    skills: PropTypes.arrayOf(
      PropTypes.shape({
        icon: PropTypes.string.isRequired,
        name: PropTypes.string.isRequired,
      }),
    ),
    start: PropTypes.string.isRequired,
    style: PropTypes.instanceOf(Object),
    text: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    withSkillsDetails: PropTypes.bool,
  }).isRequired,
  isOwn: PropTypes.bool,
};

const MemoizedMessageEvent = React.memo(MessageEvent);
export default MemoizedMessageEvent;
