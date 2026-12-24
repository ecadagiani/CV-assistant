/**
 * The dates of the events for a visitor whose clock is not in UTC, at an hour when their month is not the one of UTC:
 * the last evening of a month in New York, the first night of a month in Paris.
 */
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Event from '../Event/index.tsx';
import Timeline from './index.tsx';

const JOB = {
  end: '2013-04-01T00:00:00.000Z',
  id: 'job',
  start: '2010-10-01T00:00:00.000Z',
  text: 'Built robots.',
  timelinePosition: 0,
  title: 'Acme Robotics',
};
const MISSION = {
  id: 'mission',
  ongoing: true,
  start: '2024-06-01T00:00:00.000Z',
  text: 'Still going on.',
  timelinePosition: 0,
  title: 'Globex mission',
};

/** How many months are drawn, without the three squares over the current month of an ongoing event. */
const nbMonths = (container: HTMLElement, isOngoing = false) =>
  container.querySelectorAll('rect').length - (isOngoing ? 3 : 0);

describe.each([
  {
    clock: { day: 31, hour: 21, monthIndex: 4 }, // 1 June, 01:00 in UTC
    monthsSinceJune2024: 24,
    offsetMinutes: 240,
    startOfJune: 'June 2026',
    timeZone: 'America/New_York',
  },
  {
    clock: { day: 1, hour: 0, monthIndex: 5 }, // 31 May, 22:00 in UTC
    monthsSinceJune2024: 25,
    offsetMinutes: -120,
    startOfJune: 'ongoing, since June 2026',
    timeZone: 'Europe/Paris',
  },
])('the event dates in $timeZone', ({ clock, monthsSinceJune2024, offsetMinutes, startOfJune, timeZone }) => {
  beforeEach(() => {
    // Node applies a new TZ to the Dates created after it
    vi.stubEnv('TZ', timeZone);
    vi.useFakeTimers({ now: new Date(2026, clock.monthIndex, clock.day, clock.hour), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('runs on the clock of the case', () => {
    expect(new Date().getTimezoneOffset()).toBe(offsetMinutes);
  });

  it('draws and dates an event from its first to its last month', () => {
    const { container } = render(<Timeline content={{ events: [JOB] }} />);

    expect(nbMonths(container)).toBe(31);
    expect(screen.getByText('Oct 2010 – Apr 2013 · 2 years and 7 months')).toBeDefined();
  });

  it('dates the card of an event alone', () => {
    render(<Event event={JOB} />);
    render(<Event event={MISSION} />);

    expect(screen.getByText('Oct 2010 – Apr 2013 · 2 years and 7 months')).toBeDefined();
    expect(screen.getByText('ongoing, since June 2024')).toBeDefined();
  });

  it("runs an ongoing event to the month of the visitor's clock", () => {
    const { container } = render(<Timeline content={{ events: [MISSION] }} />);

    expect(nbMonths(container, true)).toBe(monthsSinceJune2024);
  });

  it("compares the start of an ongoing event with the month of the visitor's clock", () => {
    render(<Timeline content={{ events: [{ ...MISSION, start: '2026-06-01T00:00:00.000Z' }] }} />);

    expect(screen.getByText(startOfJune)).toBeDefined();
  });
});
