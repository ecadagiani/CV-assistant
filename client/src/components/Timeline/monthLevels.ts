import type { Month } from 'src/utils/eventPeriod';

import type { DatedEvent } from './timelineItems';

/** The shade of a month with so many events, or more. */
export const HIGHEST_LEVEL = 3;
/** The shade of a square: how many events its month holds. */
export const COUNT_LEVELS = [0, 1, 2, HIGHEST_LEVEL] as const;
type CountLevel = (typeof COUNT_LEVELS)[number];
/** `now` is the current month of an event that goes on. */
export type Level = 'now' | CountLevel;

export const nbEventsIn = (datedEvents: readonly DatedEvent[], month: Month): number =>
  datedEvents.filter(({ period }) => period.first <= month && month <= period.last).length;

const isNow = (datedEvents: readonly DatedEvent[], month: Month) =>
  datedEvents.some(({ period }) => period.isOngoing && period.last === month);

export const toLevel = (datedEvents: readonly DatedEvent[], month: Month): Level =>
  isNow(datedEvents, month) ? 'now' : (COUNT_LEVELS[nbEventsIn(datedEvents, month)] ?? HIGHEST_LEVEL);
