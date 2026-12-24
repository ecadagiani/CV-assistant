import type { Month } from 'src/utils/eventPeriod';

import type { DatedEvent } from './timelineItems';

const HIGHEST_LEVEL = 3;
/** How many events a month holds. The highest level also stands for more. */
export const COUNT_LEVELS = [0, 1, 2, HIGHEST_LEVEL] as const;
type CountLevel = (typeof COUNT_LEVELS)[number];
/** The shade of a square. `now` is the current month of an ongoing event. */
export type Level = 'now' | CountLevel;

const countEvents = (datedEvents: readonly DatedEvent[], month: Month) =>
  datedEvents.filter(({ period }) => period.first <= month && month <= period.last).length;

const isNow = (datedEvents: readonly DatedEvent[], month: Month) =>
  datedEvents.some(({ period }) => period.isOngoing && period.last === month);

const toLevel = (datedEvents: readonly DatedEvent[], month: Month): Level =>
  isNow(datedEvents, month) ? 'now' : (COUNT_LEVELS[countEvents(datedEvents, month)] ?? HIGHEST_LEVEL);

/** The level of each month, in the order of the months. */
export const toMonthLevels = (
  datedEvents: readonly DatedEvent[],
  months: readonly Month[],
): ReadonlyMap<Month, Level> => new Map(months.map((month) => [month, toLevel(datedEvents, month)]));

/** Whether some month holds more events than the highest level says. */
export const hasBusierMonth = (datedEvents: readonly DatedEvent[], levels: ReadonlyMap<Month, Level>): boolean =>
  [...levels].some(([month, level]) => level === HIGHEST_LEVEL && countEvents(datedEvents, month) > HIGHEST_LEVEL);

/** Whether the page starts with the current month of an ongoing event, rather than with a month to come. */
export function isCareerOngoing(levels: ReadonlyMap<Month, Level>): boolean {
  const [firstLevel] = levels.values();
  return firstLevel === 'now';
}
