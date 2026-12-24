import { describe, expect, it } from 'vitest';

import { monthOf, months } from '../../../test/helpers/careers.ts';
import { nbEventsIn, toLevel } from './monthLevels.ts';
import { toDatedEvents } from './timelineItems.ts';

const NOW = new Date(2001, 4, 20); // the month 16

describe('the level of a month', () => {
  const dated = toDatedEvents(
    [months(0, 5), months(1, 4), months(2, 3), months(3, 1), months(8, 1, { ongoing: true })],
    NOW,
  );

  it('counts the events of the month, up to three', () => {
    expect([0, 1, 2, 3, 6].map((month) => nbEventsIn(dated, monthOf(month)))).toStrictEqual([1, 2, 3, 4, 0]);
    expect([0, 1, 2, 3, 6].map((month) => toLevel(dated, monthOf(month)))).toStrictEqual([1, 2, 3, 3, 0]);
  });

  it('tells the current month of an event that goes on, and not the current month of another one', () => {
    expect([15, 16].map((month) => toLevel(dated, monthOf(month)))).toStrictEqual([1, 'now']);
    expect(toLevel(toDatedEvents([months(16, 1)], NOW), monthOf(16))).toBe(1);
  });
});
