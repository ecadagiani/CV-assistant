import { useState } from 'react';

import type { TimelineContent } from '@cv-assistant/contract/payloads.ts';

import MessageLine from 'src/components/MessageLine';

import type { TimelineMonthEvent } from './utils';

import EventModal from './EventModal';
import Month from './Month';
import * as Styled from './styles';
import { getTimelineMonths, parseServerTimelineData } from './utils';

function Timeline({ timelineData }: { timelineData: TimelineContent }) {
  const [modalEvent, setModalEvent] = useState<null | TimelineMonthEvent>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const months = getTimelineMonths(parseServerTimelineData(timelineData));

  const onOpenEventModal = (event: TimelineMonthEvent) => {
    setModalEvent(event);
    setIsModalOpen(true);
  };

  return (
    <MessageLine>
      <Styled.TimelineContainer>
        {months.map(({ date, events, isSkip, withName }, index) => (
          <Month
            date={date}
            events={events}
            isFirst={index === 0}
            isLast={index === months.length - 1}
            isSkip={isSkip}
            key={date.getTime()}
            onOpenEventModal={onOpenEventModal}
            withName={withName}
          />
        ))}
        <EventModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
          }}
          {...modalEvent}
        />
      </Styled.TimelineContainer>
    </MessageLine>
  );
}

export default Timeline;
