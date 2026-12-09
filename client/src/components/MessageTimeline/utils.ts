import findIndex from 'lodash/findIndex';
import orderBy from 'lodash/orderBy';

import type { TimelineContent, TimelineEvent } from '@cv-assistant/contract/payloads.ts';
import type { TimeSkip } from 'src/utils/date';

import { getNbMonthsBetweenDates } from 'src/utils/date';

/** The timeline once its dates are parsed and rounded down to the month. */
export type ParsedTimeline = TimelineContent<Date>;

export type TimelineMonthEvent = { timeSkips: TimeSkip[] } & TimelineEvent<Date>;

export type TimelineMonth = {
  date: Date;
  events: TimelineMonthEvent[];
  /** The month is the last of an event's line. */
  isEndOfLine: boolean;
  /** Display a dotted line. */
  isSkip: boolean;
  /** Display the month name. */
  withName: boolean;
};

function createYearMonthDate(date: string) {
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth());
}

function applyMonthOffset(date: Date, monthOffset: number) {
  return new Date(date.getFullYear(), date.getMonth() + monthOffset);
}

/** The month of `date` in `months`. Every event date is in the list, which covers the first to the last event. */
function getMonthOf(months: TimelineMonth[], date: Date): TimelineMonth {
  const month = months[findIndex(months, { date })];
  if (!month) throw new TypeError(`The timeline has no month for ${date.toISOString()}`);
  return month;
}

export function parseServerTimelineData(serverTimelineData: TimelineContent): ParsedTimeline {
  return {
    ...serverTimelineData,
    events: serverTimelineData.events.map((event) => ({
      ...event,
      end: event.end ? createYearMonthDate(event.end) : undefined,
      start: createYearMonthDate(event.start),
    })),
  };
}

export function findTimeSkipsForEvent(
  event: { end?: Date | undefined; start: Date },
  timeSkips: TimeSkip[],
): TimeSkip[] {
  const { end, start } = event;
  if (!end) return [];
  return timeSkips.filter(
    (timeSkip) => (start <= timeSkip.start && timeSkip.start < end) || (start < timeSkip.end && timeSkip.end <= end),
  );
}

export function getTimelineMonths(timelineData: ParsedTimeline): TimelineMonth[] {
  // get first and last date of all events
  const { firstDate, lastDate } = timelineData.events.reduce(
    ({ firstDate, lastDate }, event) => {
      const { end, start } = event;
      return {
        firstDate: start < firstDate ? start : end && end < firstDate ? end : firstDate,
        lastDate: end && end > lastDate ? end : start > lastDate ? start : lastDate,
      };
    },
    { firstDate: new Date(2500, 0), lastDate: new Date(1700, 0) },
  );

  // Create all months between first and last event in months array
  // last month to first month
  const nbMonths = getNbMonthsBetweenDates(firstDate, lastDate) + 1;
  let months = Array.from({ length: nbMonths }, (_, index): TimelineMonth => ({
    date: applyMonthOffset(lastDate, -index),
    events: [],
    isEndOfLine: false,
    isSkip: false,
    withName: false,
  }));

  // Add events to months, and set withName to true
  timelineData.events.forEach((event) => {
    const topMonth = getMonthOf(months, event.end ?? event.start);
    topMonth.withName = true;
    topMonth.events.push({
      ...event, // {start, end, timelinePosition, title, text, icon, color, skills, ...}
      timeSkips: [], // [{start, end}, ...] - display dotted lines
    });
    if (event.end) {
      const bottomMonth = getMonthOf(months, event.start);
      bottomMonth.withName = true;
      bottomMonth.isEndOfLine = true;
    }
  });

  // sort months most recent to oldest
  months = orderBy(months, ['date'], ['desc']);

  // remove and skip empty period
  const { skipKeepEndMonth = false, skipKeepStartMonth = true, skipMinLength = 2 } = timelineData.params ?? {};

  const monthsToSkip: TimeSkip[] = [];
  const skipLength = skipMinLength + (skipKeepEndMonth ? 1 : 0) + (skipKeepStartMonth ? 1 : 0);
  let emptyMonthCount = 0;
  months.forEach((month) => {
    if (month.events.length === 0 && !month.isEndOfLine) {
      emptyMonthCount++;
      return;
    }
    // month have event
    if (emptyMonthCount >= skipLength) {
      monthsToSkip.push({
        end: applyMonthOffset(month.date, emptyMonthCount + (skipKeepEndMonth ? 0 : 1)),
        start: applyMonthOffset(month.date, skipKeepStartMonth ? 1 : 0),
      });
    }
    emptyMonthCount = 0;
  });

  // Remove months that are skipped
  monthsToSkip.forEach((skip) => {
    months = months.filter((month) => month.date <= skip.start || month.date >= skip.end);
    const startMonth = months[findIndex(months, { date: skip.start })];
    if (startMonth) {
      startMonth.withName = true;
    }
    const endMonth = months[findIndex(months, { date: skip.end })];
    if (endMonth) {
      endMonth.isSkip = true; // display dotted line to the line above the skipped month
      endMonth.withName = true;
    }
  });

  months.forEach(({ events }) => {
    events.forEach((event) => {
      event.timeSkips = findTimeSkipsForEvent(event, monthsToSkip);
    });
  });

  return months;
}
