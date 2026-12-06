import { get, last, orderBy } from 'lodash';
import PropTypes from 'prop-types';
import React, { useMemo } from 'react';

import Tooltip from 'src/components/Tooltip';
import { useUniqId } from 'src/hooks/useUniqId';
import { applyColor } from 'src/styles/colors';
import { getNbMonthsBetweenDates } from 'src/utils/date';

import * as Styled from './styles';

function EventLine({
  color,
  end = undefined,
  onOpenEventModal,
  start,
  timelinePosition,
  timeSkips = [],
  title,
  titleLine = '',
}) {
  const id = useUniqId('tooltip-eventline-');
  const nbMonths = useMemo(() => getNbMonthsBetweenDates(start, end, timeSkips), [start, end, timeSkips]);

  const memoizedLines = useMemo(() => {
    // create lines [{startIndex, endIndex, isSkip, timeSkip}, ...] startIndex and endIndex are month indexes transformed to percentage in the svg
    // the lines are draw top (most recent) to bottom (oldest)
    // startIndex=0 is the top of the svg, endIndex=100 is the bottom of the svg
    const lines = [];

    orderBy(timeSkips, ['start'], ['desc']).forEach((timeSkip) => {
      // create the normal line, and the skipped next line
      // get the previous top date
      const previousTopDate = get(last(lines), 'timeSkip.start', end);
      const normalLineStartIndex = get(last(lines), 'endIndex', 0);
      const normalLineEndIndex =
        get(last(lines), 'endIndex', 0) + getNbMonthsBetweenDates(timeSkip.end, previousTopDate);
      const skippedLineStartIndex = normalLineEndIndex;
      const skippedLineEndIndex = skippedLineStartIndex + 1;

      lines.push({ endIndex: normalLineEndIndex, isSkip: false, startIndex: normalLineStartIndex });
      lines.push({
        endIndex: skippedLineEndIndex,
        isSkip: true,
        startIndex: skippedLineStartIndex,
        timeSkip,
      });
    });

    lines.push({ endIndex: nbMonths, isSkip: false, startIndex: get(last(lines), 'endIndex', 0) });
    return lines;
  }, [end, timeSkips, nbMonths]);

  return (
    <>
      <Styled.EventLineContainer
        $color={applyColor(color)}
        $nbMonths={nbMonths}
        $timelinePosition={timelinePosition}
        data-tooltip-id={id}
        onClick={onOpenEventModal}
      >
        <svg height="100%" width="100%" xmlns="http://www.w3.org/2000/svg">
          {memoizedLines.map(({ endIndex, isSkip, startIndex }) => (
            <line
              key={`${startIndex}-${endIndex}`}
              stroke={applyColor(color)}
              strokeDasharray={
                isSkip ? 'var(--event_line_skip_dash_length) var(--event_line_skip_dash_space)' : undefined
              }
              strokeDashoffset={isSkip ? '0' : undefined}
              strokeLinecap="round"
              strokeWidth="var(--event_line_thickness)"
              x1="50%"
              x2="50%"
              y1={`${(startIndex / nbMonths) * 100}%`}
              y2={`${(endIndex / nbMonths) * 100}%`}
            />
          ))}
        </svg>
        <Styled.EventLineTitle>{titleLine || title}</Styled.EventLineTitle>
      </Styled.EventLineContainer>
      <Tooltip content={title} float id={id} noArrow place="right" />
    </>
  );
}

EventLine.propTypes = {
  color: PropTypes.string.isRequired,
  end: PropTypes.instanceOf(Date),
  onOpenEventModal: PropTypes.func.isRequired,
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
};

const MemoizedEventLine = React.memo(EventLine);
export default MemoizedEventLine;
