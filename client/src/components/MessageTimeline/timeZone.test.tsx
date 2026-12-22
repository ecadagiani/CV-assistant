/**
 * The dates of the events for a visitor whose clock is not in UTC, at an hour when their month is not the one of UTC:
 * the last evening of a month in New York, the first night of a month in Paris.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import MessageEvent from '../MessageEvent/index.tsx';
import Timeline from './index.tsx';

const JOB = {
  end: '2022-03-01T00:00:00.000Z',
  id: 'job',
  start: '2018-09-01T00:00:00.000Z',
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

/** The months drawn, from the most recent to the oldest. */
const drawnMonths = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>('[data-month]')].map((month) => month.dataset['month']);

describe.each([
  {
    clock: { day: 31, hour: 21, monthIndex: 4 }, // 1 June, 01:00 in UTC
    currentMonth: '5/2026',
    offsetMinutes: 240,
    startOfJune: 'From June 2026',
    timeZone: 'America/New_York',
  },
  {
    clock: { day: 1, hour: 0, monthIndex: 5 }, // 31 May, 22:00 in UTC
    currentMonth: '6/2026',
    offsetMinutes: -120,
    startOfJune: 'Since June 2026',
    timeZone: 'Europe/Paris',
  },
])('the event dates in $timeZone', ({ clock, currentMonth, offsetMinutes, startOfJune, timeZone }) => {
  beforeEach(() => {
    // Node applies a new TZ to the Dates created after it
    vi.stubEnv('TZ', timeZone);
    vi.useFakeTimers({ now: new Date(2026, clock.monthIndex, clock.day, clock.hour), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  /** The full dates of the job, in the format of the visitor. */
  const jobDates = () => `${new Date(2018, 8, 1).toLocaleDateString()} - ${new Date(2022, 2, 1).toLocaleDateString()}`;

  it('runs on the clock of the case', () => {
    expect(new Date().getTimezoneOffset()).toBe(offsetMinutes);
  });

  it('draws an event from its first to its last month, in the timeline and in its modal', () => {
    const { container } = render(<Timeline timelineData={{ events: [JOB] }} />);

    expect(drawnMonths(container).at(0)).toBe('3/2022');
    expect(drawnMonths(container).at(-1)).toBe('9/2018');
    expect(screen.getByText('March').textContent).toBe('March2022');
    expect(screen.getByText('September').textContent).toBe('September2018');

    fireEvent.click(screen.getByRole('button', { name: /read more/i }));
    expect(screen.getByText(jobDates())).toBeDefined();
  });

  it('dates the card of a company', () => {
    render(<MessageEvent event={JOB} />);
    render(<MessageEvent event={MISSION} />);

    expect(screen.getByText(jobDates())).toBeDefined();
    expect(screen.getByText('Since June 2024')).toBeDefined();
  });

  it("runs an ongoing event to the month of the visitor's clock", () => {
    const { container } = render(<Timeline timelineData={{ events: [MISSION] }} />);

    expect(screen.getByText('Since June 2024')).toBeDefined();
    expect(drawnMonths(container).at(0)).toBe(currentMonth);
    expect(drawnMonths(container).at(-1)).toBe('6/2024');
  });

  it("compares the start of an ongoing event with the month of the visitor's clock", () => {
    render(<Timeline timelineData={{ events: [{ ...MISSION, start: '2026-06-01T00:00:00.000Z' }] }} />);

    expect(screen.getByText(startOfJune)).toBeDefined();
  });
});
