/** Careers for the tests of the layout of the timeline, whose months are counted from 2000-01. */
import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import type { ItemSize } from '../../src/components/Timeline/placeItems.ts';
import type { TimelineItem } from '../../src/components/Timeline/timelineItems.ts';

import { layoutTimeline } from '../../src/components/Timeline/layoutTimeline.ts';
import { toDatedEvents, toStretches, toTimelineItems } from '../../src/components/Timeline/timelineItems.ts';
import { DENSE_TIMELINE, DENSE_TIMELINE_NOW } from './denseTimeline.ts';
import { seededRandom } from './seededRandom.ts';

const dateOf = (month: number) => new Date(Date.UTC(2000, month)).toISOString();

/** The number of a month, as the layout names it. */
export const monthOf = (month: number) => 2000 * 12 + month;

/** An event of `nbMonths` months from the month `start`. */
export const months = (start: number, nbMonths: number, rest: Partial<TimelineEvent> = {}): TimelineEvent => ({
  end: nbMonths > 1 ? dateOf(start + nbMonths - 1) : undefined,
  id: `${start}+${nbMonths}`,
  start: dateOf(start),
  text: '',
  timelinePosition: 1,
  title: '',
  ...rest,
});

/** Those of the real cards and lines, on a wide page. */
const sizeOf = (item: TimelineItem): ItemSize =>
  item.type === 'steps' ? { dateMiddle: 14, height: 28 * item.steps.length } : { dateMiddle: 23, height: 142 };

export function layOut(events: readonly TimelineEvent[]) {
  const datedEvents = toDatedEvents(events, DENSE_TIMELINE_NOW);
  const stretches = toStretches(datedEvents);
  const items = toTimelineItems(datedEvents, stretches);
  const sizes = new Map(items.map((item) => [item.id, sizeOf(item)]));
  const isGoingOn = datedEvents.some(({ period }) => period.isOngoing);
  return { items, layout: layoutTimeline({ isGoingOn, items, sizes, stretches }), sizes };
}

/** Long and short events, close and far, some of them at the same time. */
function randomEvents(seed: number): TimelineEvent[] {
  const random = seededRandom(seed);
  const upTo = (max: number) => Math.floor(random() * max);
  let month = 0;
  const events = Array.from({ length: 3 + upTo(28) }, (_, index) => {
    month += upTo(4) === 0 ? upTo(30) : upTo(6);
    return months(month, upTo(2) === 0 ? 1 + upTo(2) : 1 + upTo(26), { id: String(index) });
  });
  return upTo(2) ? [...events, months(280 + upTo(10), 1, { id: 'now', ongoing: true })] : events;
}

const CAREERS = [DENSE_TIMELINE, ...Array.from({ length: 200 }, (_, index) => randomEvents(index + 1))].map(layOut);

/** The careers whose layout breaks a rule, by their index: 0 is the dense one, and the others the seeds of random ones. */
export const careersWithout = (isRight: (laidOut: ReturnType<typeof layOut>) => boolean): number[] =>
  CAREERS.flatMap((laidOut, index) => (isRight(laidOut) ? [] : [index]));
