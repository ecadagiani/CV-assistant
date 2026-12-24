import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';
import type { EventPeriod, Month } from 'src/utils/eventPeriod';

import { getEventPeriod } from 'src/utils/eventPeriod';

export type DatedEvent = { event: TimelineEvent; period: EventPeriod };

/** What stands beside the squares, from its first to its last month: the card of a period, or a list of short steps. */
export type TimelineItem = (
  | {
      /** From the most recent one. */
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

/** An event of so many months or fewer is a step: one line says it, where a period has a card. */
const STEP_MAX_MONTHS = 2;
/** Steps closer than this, in months between their starts, share one list. */
const LIST_MAX_DISTANCE = 12;

const nbMonths = ({ first, last }: EventPeriod) => last - first + 1;
const isStep = ({ period }: DatedEvent) => !period.isOngoing && nbMonths(period) <= STEP_MAX_MONTHS;

const isInside = (period: EventPeriod, other: EventPeriod) =>
  other.first <= period.first && period.last <= other.last && nbMonths(period) < nbMonths(other);

/** The months of an event, or of an item, most recent first. */
export const toMonths = ({ first, last }: Pick<EventPeriod, 'first' | 'last'>): Month[] =>
  Array.from({ length: last - first + 1 }, (_, index) => last - index);

/** The events with their months, from the most recent start. `now` is on the clock of the visitor. */
export const toDatedEvents = (events: readonly TimelineEvent[], now: Date): DatedEvent[] =>
  events
    .map((event) => ({ event, period: getEventPeriod(event, now) }))
    .toSorted((a, b) => b.period.first - a.period.first || b.period.last - a.period.last);

/** The months where something happened and those in between, most recent first, cut at each long time without any event. */
export function toStretches(datedEvents: readonly DatedEvent[], skipMinLength = 3): Month[][] {
  const busyMonths = new Set(datedEvents.flatMap(({ period }) => toMonths(period)));
  const stretches: Month[][] = [];
  for (const month of [...busyMonths].sort((a, b) => b - a)) {
    const stretch = stretches.at(-1);
    const nbEmptyMonths = (stretch?.at(-1) ?? Infinity) - month - 1;
    if (stretch && nbEmptyMonths < skipMinLength)
      stretch.push(...Array.from({ length: nbEmptyMonths + 1 }, (_, index) => month + nbEmptyMonths - index));
    else stretches.push([month]);
  }
  return stretches;
}

/** Cuts the steps, most recent first, where two of them are far from each other. */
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

/** What the timeline shows. A list of steps never goes over a skipped time: each item is whole in one stretch. */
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
