import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';
import type { EventPeriod, Month } from 'src/utils/eventPeriod';

import { getEventPeriod } from 'src/utils/eventPeriod';

/** The square of a month. `now` is the current month of an event that goes on. */
export type MonthCell = { kind: 'now' | 'study' | 'work'; month: Month };

/** The column of the squares: the main path on the left, what happened beside it on the right. */
export type Lane = 'main' | 'side';

/** What the timeline draws with one card: its squares, most recent first, and what the card says. */
export type TimelineItem = {
  cells: readonly MonthCell[];
  id: string;
  lane: Lane;
} & (
  | {
      event: TimelineEvent;
      /** A longer event covers all of its months. */
      isParallel: boolean;
      period: EventPeriod;
      type: 'period';
    }
  | { event: TimelineEvent; period: EventPeriod; type: 'step' }
  | { steps: readonly DatedEvent[]; type: 'group' }
);

export type DatedEvent = { event: TimelineEvent; period: EventPeriod };

/** An event of so many months or fewer is a step: its card has no room for more than a date and a title. */
const STEP_MAX_MONTHS = 2;
/** Steps that follow each other closely share one card, from this number on. */
const GROUP_MIN_STEPS = 4;
/** How close: fewer months than this between the starts of two steps. */
const GROUP_MAX_DISTANCE = 12;

const nbMonths = ({ first, last }: EventPeriod) => last - first + 1;
const isStep = ({ period }: DatedEvent) => !period.isOngoing && nbMonths(period) <= STEP_MAX_MONTHS;

const isInside = (period: EventPeriod, other: EventPeriod) =>
  other.first <= period.first && period.last <= other.last && nbMonths(period) < nbMonths(other);

function toCells({ event, period }: DatedEvent): MonthCell[] {
  const kind = event.kind ?? 'work';
  return Array.from({ length: nbMonths(period) }, (_, index) => ({
    kind: period.isOngoing && index === 0 ? 'now' : kind,
    month: period.last - index,
  }));
}

/** The squares of a group: the months of its steps, each once, without those in between. */
function toGroupCells(steps: readonly DatedEvent[]): MonthCell[] {
  const cells = new Map(steps.flatMap(toCells).map((cell) => [cell.month, cell]));
  return [...cells.values()].sort((a, b) => b.month - a.month);
}

/** Cuts the steps, most recent first, where two of them are far from each other. */
function toRuns(steps: readonly DatedEvent[]): DatedEvent[][] {
  const runs: DatedEvent[][] = [];
  for (const step of steps) {
    const run = runs.at(-1);
    const previous = run?.at(-1);
    if (run && previous && previous.period.first - step.period.first < GROUP_MAX_DISTANCE) run.push(step);
    else runs.push([step]);
  }
  return runs;
}

/** What the timeline draws, from the most recent start. `now` is on the clock of the visitor. */
export function toTimelineItems(events: readonly TimelineEvent[], now: Date): TimelineItem[] {
  const datedEvents = events
    .map((event) => ({ event, period: getEventPeriod(event, now) }))
    .toSorted((a, b) => b.period.first - a.period.first);
  const periods = datedEvents.filter((dated) => !isStep(dated));
  const runs = toRuns(datedEvents.filter(isStep));

  const base = (dated: DatedEvent) => ({
    ...dated,
    cells: toCells(dated),
    id: dated.event.id,
    lane: dated.event.timelinePosition === 1 ? ('main' as const) : ('side' as const),
  });
  const periodItems = periods.map((dated): TimelineItem => ({
    ...base(dated),
    isParallel: periods.some(({ period }) => isInside(dated.period, period)),
    type: 'period',
  }));
  const stepItems = runs.flatMap((steps): TimelineItem[] =>
    steps.length < GROUP_MIN_STEPS
      ? steps.map((step) => ({ ...base(step), type: 'step' }))
      : [
          {
            cells: toGroupCells(steps),
            id: `group-${steps.map(({ event }) => event.id).join('-')}`,
            lane: 'side',
            steps,
            type: 'group',
          },
        ],
  );
  return [...periodItems, ...stepItems];
}
