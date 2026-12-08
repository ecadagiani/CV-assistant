import type { Ref } from 'react';

import type { TimelineMonthEvent } from './utils';

import EventCard from './EventCard';
import EventLine from './EventLine';
import * as Styled from './styles';

type EventProps = {
  onOpenEventModal: () => void;
  ref?: Ref<HTMLDivElement> | undefined;
} & TimelineMonthEvent;

function Event({
  color,
  end,
  icon,
  iconAlt,
  onOpenEventModal,
  ref,
  skills = [],
  start,
  summarizedText,
  text,
  timelinePosition,
  timeSkips,
  title,
  titleLine = '',
  withEventDetail = true,
}: EventProps) {
  return (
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
  );
}

export default Event;
