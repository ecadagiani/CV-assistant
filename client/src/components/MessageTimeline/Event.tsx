import React, { forwardRef } from 'react';

import type { TimelineMonthEvent } from './utils';

import EventCard from './EventCard';
import EventLine from './EventLine';
import * as Styled from './styles';

interface EventProps extends TimelineMonthEvent {
  onOpenEventModal: () => void;
}

const Event = forwardRef<HTMLDivElement, EventProps>(
  (
    {
      color,
      end,
      icon,
      iconAlt,
      onOpenEventModal,
      skills = [],
      start,
      summarizedText,
      text,
      timelinePosition,
      timeSkips,
      title,
      titleLine = '',
      withEventDetail = true,
    },
    ref,
  ) => (
    <Styled.EventContainer $isLine={!!end} $timelinePosition={timelinePosition} ref={ref}>
      <Styled.CardLink />
      {end ? (
        <EventLine
          color={color}
          end={end}
          onOpenEventModal={onOpenEventModal}
          start={start}
          timeSkips={timeSkips}
          title={title}
          titleLine={titleLine}
        />
      ) : (
        <Styled.Point $timelinePosition={timelinePosition} />
      )}
      <EventCard
        end={end}
        icon={icon}
        iconAlt={iconAlt}
        onOpenEventModal={onOpenEventModal}
        skills={skills}
        start={start}
        summarizedText={summarizedText}
        text={text}
        title={title}
        withEventDetail={withEventDetail}
      />
    </Styled.EventContainer>
  ),
);

const MemoizedEvent = React.memo(Event);
export default MemoizedEvent;
