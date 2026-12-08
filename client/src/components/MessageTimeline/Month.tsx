import React from 'react';

import { useComponentHeight } from 'src/hooks/useComponentSize';

import type { TimelineMonthEvent } from './utils';

import Event from './Event';
import Graduation from './Graduation';
import * as Styled from './styles';

interface MonthProps {
  date: Date;
  events: TimelineMonthEvent[];
  isFirst?: boolean | undefined;
  isLast?: boolean | undefined;
  isSkip?: boolean | undefined;
  onOpenEventModal: (event: TimelineMonthEvent) => void;
  withName?: boolean | undefined;
}

function Month({
  date,
  events,
  isFirst = false,
  isLast = false,
  isSkip = false,
  onOpenEventModal,
  withName = false,
}: MonthProps) {
  // to avoid new message to overlap with last event, we need to know the height of last event and add it to the last month container
  const [lastEventRef, lastEventHeight] = useComponentHeight();

  return (
    <>
      <Styled.MonthContainer data-month={`${date.getMonth() + 1}/${date.getFullYear()}`}>
        <Graduation date={date} isFirst={isFirst} isSkip={isSkip} withName={withName} />
        {events.map((event, index) => (
          <Event
            key={index}
            onOpenEventModal={() => {
              onOpenEventModal(event);
            }}
            {...event}
            ref={isLast && index === events.length - 1 ? lastEventRef : null}
          />
        ))}
      </Styled.MonthContainer>
      {isLast && (
        <Styled.LastMonthContainer $lastEventHeight={lastEventHeight}>
          <Graduation date={date} isFirst={false} isSkip={false} withName={false} />
        </Styled.LastMonthContainer>
      )}
    </>
  );
}

const MemoizedMonth = React.memo(Month);
export default MemoizedMonth;
