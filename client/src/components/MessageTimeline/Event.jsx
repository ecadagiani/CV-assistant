import PropTypes from 'prop-types';
import React, { forwardRef } from 'react';

import EventCard from './EventCard';
import EventLine from './EventLine';
import * as Styled from './styles';

const Event = forwardRef(
  (
    {
      color = undefined,
      end = undefined,
      icon = undefined,
      iconAlt = undefined,
      onOpenEventModal,
      skills = [],
      start,
      style = undefined,
      summarizedText = undefined,
      text,
      timelinePosition,
      timeSkips = [],
      title,
      titleLine = '',
      withEventDetail = true,
    },
    ref,
  ) => (
    <Styled.EventContainer $isLine={!!end} $style={style} $timelinePosition={timelinePosition} ref={ref}>
      <Styled.CardLink />
      {end ? (
        <EventLine
          color={color}
          end={end}
          onOpenEventModal={onOpenEventModal}
          start={start}
          style={style}
          timelinePosition={timelinePosition}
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

Event.propTypes = {
  color: PropTypes.string,
  end: PropTypes.instanceOf(Date),
  icon: PropTypes.string,
  iconAlt: PropTypes.string,
  onOpenEventModal: PropTypes.func.isRequired,
  skills: PropTypes.arrayOf(
    PropTypes.shape({
      icon: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
    }),
  ),
  start: PropTypes.instanceOf(Date).isRequired,
  style: PropTypes.instanceOf(Object),
  summarizedText: PropTypes.string,
  text: PropTypes.string.isRequired,
  timelinePosition: PropTypes.number.isRequired,
  timeSkips: PropTypes.arrayOf(
    PropTypes.shape({
      end: PropTypes.instanceOf(Date).isRequired,
      start: PropTypes.instanceOf(Date).isRequired,
    }),
  ),
  title: PropTypes.string.isRequired,
  titleLine: PropTypes.string,
  withEventDetail: PropTypes.bool,
};

const MemoizedEvent = React.memo(Event);
export default MemoizedEvent;
