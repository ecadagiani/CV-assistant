import React from 'react';

import type { TimelineEvent } from 'contract/payloads';

import { Bubble } from 'src/components/MessageBubble/styles';
import MessageLine from 'src/components/MessageLine';

import EventDescription from './EventDescription';
import EventSkillsBubble from './EventSkillsBubble';
import EventSlide from './EventSlide';
import * as Styled from './styles';

function MessageEvent({ event }: { event: TimelineEvent }) {
  const start = new Date(event.start);
  const end = event.end ? new Date(event.end) : undefined;
  return (
    <MessageLine>
      <Styled.BubbleEventContainer>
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
      {event.withSkillsDetails && event.skills?.length ? (
        <Styled.BubbleEventContainer>
          <Bubble>
            <EventSkillsBubble skills={event.skills} />
          </Bubble>
        </Styled.BubbleEventContainer>
      ) : null}
      <Styled.BubbleEventContainer>
        <EventSlide captures={event.captures} capturesOptions={event.capturesOptions} title={event.title} />
      </Styled.BubbleEventContainer>
    </MessageLine>
  );
}

const MemoizedMessageEvent = React.memo(MessageEvent);
export default MemoizedMessageEvent;
