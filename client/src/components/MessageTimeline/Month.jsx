import PropTypes from 'prop-types';
import React from 'react';

import { useComponentHeight } from 'src/hooks/useComponentSize';

import Event from './Event';
import Graduation from './Graduation';
import * as Styled from './styles';

function Month({ date, events, isFirst = false, isLast = false, isSkip = false, onOpenEventModal, withName = false }) {
  // to avoid new message to overlap with last event, we need to know the height of last event and add it to the last month container
  const [lastEventRef, lastEventHeight] = useComponentHeight();

  return (
    <>
      <Styled.MonthContainer data-month={`${date.getMonth() + 1}/${date.getFullYear()}`}>
        <Graduation date={date} isFirst={isFirst} isLast={isLast} isSkip={isSkip} withName={withName} />
        {events.map((event, index) => (
          <Event
            key={index} // eslint-disable-line react/no-array-index-key
            onOpenEventModal={() => onOpenEventModal(event)}
            {...event}
            ref={isLast && index === events.length - 1 ? lastEventRef : null}
          />
        ))}
      </Styled.MonthContainer>
      {isLast && (
        <Styled.LastMonthContainer $lastEventHeight={lastEventHeight}>
          <Graduation date={date} isFirst={false} isLast isSkip={false} withName={false} />
        </Styled.LastMonthContainer>
      )}
    </>
  );
}

Month.propTypes = {
  date: PropTypes.instanceOf(Date).isRequired,
  events: PropTypes.arrayOf(
    PropTypes.shape({
      color: PropTypes.string,
      end: PropTypes.instanceOf(Date),
      skills: PropTypes.arrayOf(
        PropTypes.shape({
          color: PropTypes.string,
          icon: PropTypes.string.isRequired,
          id: PropTypes.string.isRequired,
          name: PropTypes.string.isRequired,
          text: PropTypes.string,
          usageRatio: PropTypes.number,
        }),
      ),
      start: PropTypes.instanceOf(Date).isRequired,
      timelinePosition: PropTypes.number.isRequired,
      timeSkips: PropTypes.arrayOf(
        PropTypes.shape({
          end: PropTypes.instanceOf(Date).isRequired,
          start: PropTypes.instanceOf(Date).isRequired,
        }),
      ),
      title: PropTypes.string.isRequired,
      titleLine: PropTypes.string,
    }),
  ).isRequired,
  isFirst: PropTypes.bool,
  isLast: PropTypes.bool,
  isSkip: PropTypes.bool,
  onOpenEventModal: PropTypes.func.isRequired,
  withName: PropTypes.bool,
};

const MemoizedMonth = React.memo(Month);
export default MemoizedMonth;
