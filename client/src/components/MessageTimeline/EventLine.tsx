import last from 'lodash/last';
import orderBy from 'lodash/orderBy';

import type { TimeSkip } from 'src/utils/date';

import Tooltip from 'src/components/Tooltip';
import { useUniqId } from 'src/hooks/useUniqId';
import { applyColor } from 'src/styles/colors';
import { getNbMonthsBetweenDates } from 'src/utils/date';

import type { TimelineMonthEvent } from './utils';

import * as Styled from './styles';

type EventLineProps = {
  /** The most recent month of the bar, after `start`. */
  lineEnd: Date;
  /** The bar goes up from the event's month to `lineEnd`, the current month, and fades out there. */
  ongoing?: boolean | undefined;
  onOpenEventModal: () => void;
} & Pick<TimelineMonthEvent, 'color' | 'start' | 'timeSkips' | 'title' | 'titleLine'>;

/** The longest fade of an ongoing bar, in months, and as a share of the bar. */
const FADE_MONTHS = 1.5;
const FADE_MAX_SHARE = 0.6;

/** A part of the line, between two month indexes counted from the top (the most recent month). */
type Line = {
  endIndex: number;
  isSkip: boolean;
  startIndex: number;
  timeSkip?: TimeSkip | undefined;
};

function EventLine({
  color,
  lineEnd,
  ongoing = false,
  onOpenEventModal,
  start,
  timeSkips,
  title,
  titleLine = '',
}: EventLineProps) {
  const id = useUniqId('tooltip-eventline-');
  const fadeId = `${id}-fade`;
  const nbMonths = getNbMonthsBetweenDates(start, lineEnd, timeSkips);
  const stroke = applyColor(color);

  // create lines [{startIndex, endIndex, isSkip, timeSkip}, ...] startIndex and endIndex are month indexes transformed to percentage in the svg
  // the lines are draw top (most recent) to bottom (oldest)
  // startIndex=0 is the top of the svg, endIndex=100 is the bottom of the svg
  const lines: Line[] = [];

  orderBy(timeSkips, ['start'], ['desc']).forEach((timeSkip) => {
    // create the normal line, and the skipped next line
    // get the previous top date
    const previousLine = last(lines);
    const previousTopDate = previousLine?.timeSkip?.start ?? lineEnd;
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
  // the fade stays on one part of the bar: where two parts meet, their round caps overlap, and a half-transparent
  // overlap would show as a dark dot. It is the first part with a length: the top part has none when the skipped
  // months come right under the current month
  const fadePart = lines.find(({ endIndex, startIndex }) => endIndex > startIndex);
  const fadeEnd = Math.min(FADE_MONTHS, fadePart?.endIndex ?? FADE_MONTHS, nbMonths * FADE_MAX_SHARE) / nbMonths;

  return (
    <>
      <Styled.EventLineContainer
        $nbMonths={nbMonths}
        $ongoing={ongoing}
        data-tooltip-id={id}
        onClick={onOpenEventModal}
      >
        <svg height="100%" width="100%" xmlns="http://www.w3.org/2000/svg">
          {ongoing && (
            // in user space: a vertical line has no width, so a gradient on its bounding box draws nothing
            <defs>
              <linearGradient gradientUnits="userSpaceOnUse" id={fadeId} x1="0" x2="0" y1="0" y2="100%">
                <stop offset="0" stopColor={stroke} stopOpacity="0" />
                <stop offset={fadeEnd} stopColor={stroke} />
              </linearGradient>
            </defs>
          )}
          {lines.map(({ endIndex, isSkip, startIndex }) => (
            <line
              key={`${startIndex}-${endIndex}`}
              stroke={ongoing ? `url(#${fadeId})` : stroke}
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
        <Styled.EventLineTitle $background={ongoing ? stroke : undefined} $ongoing={ongoing}>
          {titleLine || title}
        </Styled.EventLineTitle>
      </Styled.EventLineContainer>
      <Tooltip content={title} float id={id} noArrow place="right" />
    </>
  );
}

export default EventLine;
