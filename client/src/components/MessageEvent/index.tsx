import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { Bubble } from 'src/components/MessageBubble/styles';
import MessageLine from 'src/components/MessageLine';
import { parseEventDate } from 'src/utils/date';

import EventDescription from './EventDescription';
import EventSkillsBubble from './EventSkillsBubble';
import EventSlide from './EventSlide';
import * as Styled from './styles';

function MessageEvent({ event }: { event: TimelineEvent }) {
  const start = parseEventDate(event.start);
  const end = event.end ? parseEventDate(event.end) : undefined;
  return (
    <MessageLine>
      <Styled.BubbleEventContainer>
        <Bubble>
          <EventDescription
            end={end}
            ongoing={event.ongoing}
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

export default MessageEvent;
