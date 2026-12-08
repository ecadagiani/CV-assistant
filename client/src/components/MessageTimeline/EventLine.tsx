import { last, orderBy } from 'lodash';
import React, { useMemo } from 'react';

import type { TimeSkip } from 'src/utils/date';

import Tooltip from 'src/components/Tooltip';
import { useUniqId } from 'src/hooks/useUniqId';
import { applyColor } from 'src/styles/colors';
import { getNbMonthsBetweenDates } from 'src/utils/date';

import type { TimelineMonthEvent } from './utils';

import * as Styled from './styles';

interface EventLineProps extends Pick<TimelineMonthEvent, 'color' | 'start' | 'timeSkips' | 'title' | 'titleLine'> {
  end: Date;
  onOpenEventModal: () => void;
}

/** A part of the line, between two month indexes counted from the top (the most recent month). */
interface Line {
  endIndex: number;
  isSkip: boolean;
  startIndex: number;
  timeSkip?: TimeSkip | undefined;
}

function EventLine({ color, end, onOpenEventModal, start, timeSkips, title, titleLine = '' }: EventLineProps) {
  const id = useUniqId('tooltip-eventline-');
  const nbMonths = useMemo(() => getNbMonthsBetweenDates(start, end, timeSkips), [start, end, timeSkips]);

  const memoizedLines = useMemo(() => {
    // create lines [{startIndex, endIndex, isSkip, timeSkip}, ...] startIndex and endIndex are month indexes transformed to percentage in the svg
    // the lines are draw top (most recent) to bottom (oldest)
    // startIndex=0 is the top of the svg, endIndex=100 is the bottom of the svg
    const lines: Line[] = [];

    orderBy(timeSkips, ['start'], ['desc']).forEach((timeSkip) => {
      // create the normal line, and the skipped next line
      // get the previous top date
      const previousLine = last(lines);
      const previousTopDate = previousLine?.timeSkip?.start ?? end;
      const normalLineStartIndex = previousLine?.endIndex ?? 0;
      const normalLineEndIndex = normalLineStartIndex + getNbMonthsBetweenDates(timeSkip.end, previousTopDate);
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

    lines.push({ endIndex: nbMonths, isSkip: false, startIndex: last(lines)?.endIndex ?? 0 });
    return lines;
  }, [end, timeSkips, nbMonths]);

  return (
    <>
      <Styled.EventLineContainer $nbMonths={nbMonths} data-tooltip-id={id} onClick={onOpenEventModal}>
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

const MemoizedEventLine = React.memo(EventLine);
export default MemoizedEventLine;
