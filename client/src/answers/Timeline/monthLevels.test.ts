/** A month is a plain number here, and the current one is 5. */
import { describe, expect, it } from 'vitest';

import type { Month } from 'src/utils/eventPeriod';

import type { DatedEvent } from './timelineItems';

import { hasBusierMonth, isCareerOngoing, toMonthLevels } from './monthLevels';

const dated = (first: Month, last: Month): DatedEvent => ({
  event: { id: '', start: '', text: '', title: '' },
  period: { first, isOngoing: false, last },
});
const ONGOING: DatedEvent = {
  event: { id: '', start: '', text: '', title: '' },
  period: { first: 4, isOngoing: true, last: 5 },
};

describe('toMonthLevels', () => {
  it('should give a month the number of its events, up to three', () => {
    const levels = toMonthLevels([dated(1, 4), dated(1, 3), dated(1, 2), dated(1, 1)], [5, 4, 3, 2, 1]);

    expect([...levels]).toStrictEqual([
      [5, 0],
      [4, 1],
      [3, 2],
      [2, 3],
      [1, 3],
    ]);
  });

  it('should mark the current month, whatever else it holds, when an event is ongoing', () => {
    const levels = toMonthLevels([ONGOING, dated(5, 5)], [5, 4]);

    expect([...levels]).toStrictEqual([
      [5, 'now'],
      [4, 1],
    ]);
  });
});

describe('hasBusierMonth', () => {
  it('should be true when a month holds four events', () => {
    const datedEvents = [dated(1, 1), dated(1, 1), dated(1, 1), dated(1, 1)];

    expect(hasBusierMonth(datedEvents, new Map([[1, 3]]))).toBe(true);
  });

  it('should be false when the busiest month holds three events', () => {
    const datedEvents = [dated(1, 1), dated(1, 1), dated(1, 1)];

    expect(hasBusierMonth(datedEvents, new Map([[1, 3]]))).toBe(false);
  });

  it('should be false when the busiest month is the current one, which has a color of its own', () => {
    const datedEvents = [ONGOING, dated(5, 5), dated(5, 5), dated(5, 5)];

    expect(hasBusierMonth(datedEvents, new Map([[5, 'now']]))).toBe(false);
  });
});

describe('isCareerOngoing', () => {
  it('should be true when the page starts with the current month', () => {
    const levels = toMonthLevels([ONGOING], [5, 4]);

    expect(isCareerOngoing(levels)).toBe(true);
  });

  it('should be false when an event ends after the current month', () => {
    const levels = toMonthLevels([ONGOING, dated(1, 6)], [6, 5, 4]);

    expect(isCareerOngoing(levels)).toBe(false);
  });

  it('should be false when there is no month', () => {
    expect(isCareerOngoing(new Map())).toBe(false);
  });
});
