import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';
import type { EventPeriod, Month } from 'src/utils/eventPeriod';

import { getEventPeriod } from 'src/utils/eventPeriod';

export type DatedEvent = { event: TimelineEvent; period: EventPeriod };

/** What stands beside the squares: the card of a period, or a list of short steps. */
export type TimelineItem = (
  | {
      /** Most recent first. */
      steps: readonly DatedEvent[];
      type: 'steps';
    }
  | {
      dated: DatedEvent;
      /** A longer period covers all of its months. */
      isParallel: boolean;
      type: 'period';
    }
) & {
  first: Month;
  id: string;
  last: Month;
};

/** An event this short is a step: one line instead of a card. */
const STEP_MAX_MONTHS = 2;
/** Steps that start less than so many months apart share a list. */
const LIST_MAX_DISTANCE = 12;

const nbMonths = ({ first, last }: EventPeriod) => last - first + 1;
const isStep = ({ period }: DatedEvent) => !period.isOngoing && nbMonths(period) <= STEP_MAX_MONTHS;

const isInside = (period: EventPeriod, other: EventPeriod) =>
  other.first <= period.first && period.last <= other.last && nbMonths(period) < nbMonths(other);

/** From the last to the first one. */
export const toMonths = ({ first, last }: Pick<EventPeriod, 'first' | 'last'>): Month[] =>
  Array.from({ length: last - first + 1 }, (_, index) => last - index);

/** The events with their months, most recent start first. `now` is on the clock of the visitor. */
export const toDatedEvents = (events: readonly TimelineEvent[], now: Date): DatedEvent[] =>
  events
    .map((event) => ({ event, period: getEventPeriod(event, now) }))
    .toSorted((a, b) => b.period.first - a.period.first || b.period.last - a.period.last);

/** The months from the last to the first event, cut where nothing happened for `skipMinLength` months. */
export function toStretches(datedEvents: readonly DatedEvent[], skipMinLength = 3): Month[][] {
  const busyMonths = new Set(datedEvents.flatMap(({ period }) => toMonths(period)));
  const stretches: Month[][] = [];
  for (const month of [...busyMonths].sort((a, b) => b - a)) {
    const stretch = stretches.at(-1);
    const nbEmptyMonths = (stretch?.at(-1) ?? Infinity) - month - 1;
    if (stretch && nbEmptyMonths < skipMinLength)
      stretch.push(...toMonths({ first: month, last: month + nbEmptyMonths }));
    else stretches.push([month]);
  }
  return stretches;
}

/** Cuts the steps where two of them are far apart. */
function toLists(steps: readonly DatedEvent[]): DatedEvent[][] {
  const lists: DatedEvent[][] = [];
  for (const step of steps) {
    const list = lists.at(-1);
    const previous = list?.at(-1);
    if (list && previous && previous.period.first - step.period.first < LIST_MAX_DISTANCE) list.push(step);
    else lists.push([step]);
  }
  return lists;
}

/** A card for each period, then the lists of steps, which never go over a skipped time. */
export function toTimelineItems(
  datedEvents: readonly DatedEvent[],
  stretches: readonly (readonly Month[])[],
): TimelineItem[] {
  const periods = datedEvents.filter((dated) => !isStep(dated));
  const steps = datedEvents.filter(isStep);
  const lists = stretches.flatMap((months) => toLists(steps.filter(({ period }) => months.includes(period.last))));

  return [
    ...periods.map((dated): TimelineItem => ({
      dated,
      first: dated.period.first,
      id: dated.event.id,
      isParallel: periods.some(({ period }) => isInside(dated.period, period)),
      last: dated.period.last,
      type: 'period',
    })),
    ...lists.map((list): TimelineItem => ({
      first: Math.min(...list.map(({ period }) => period.first)),
      id: `steps-${list.map(({ event }) => event.id).join('-')}`,
      last: Math.max(...list.map(({ period }) => period.last)),
      steps: list,
      type: 'steps',
    })),
  ];
}

/** What stands out while the visitor is on an event. */
export type Lit = {
  itemId: string;
  /** Those of the event alone, not of the other steps of its list. */
  months: readonly Month[];
};

export function findLit(items: readonly TimelineItem[], eventId: null | string): Lit | undefined {
  for (const item of items) {
    const datedEvents = item.type === 'steps' ? item.steps : [item.dated];
    const dated = datedEvents.find(({ event }) => event.id === eventId);
    if (dated) return { itemId: item.id, months: toMonths(dated.period) };
  }
  return undefined;
}
