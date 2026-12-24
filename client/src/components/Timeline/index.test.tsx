import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { DENSE_TIMELINE, DENSE_TIMELINE_NOW } from '../../../test/helpers/denseTimeline.ts';
import { matchQueries } from '../../../test/helpers/matchMedia.ts';
import { TIMELINE_MESSAGE } from '../../../test/helpers/timelinePayloads.ts';
import i18n from '../../i18n/index.ts';
import { MEDIA } from '../../styles/breakpoints.ts';
import Timeline from './index.tsx';

const JOB: TimelineEvent = {
  end: '2013-03-01T00:00:00.000Z',
  id: 'job',
  start: '2012-02-01T00:00:00.000Z',
  text: 'Built **robots**.',
  timelinePosition: 1,
  title: 'Acme Robotics',
};

const cardOf = (title: string) => screen.getByRole('heading', { name: title }).closest('li') ?? document.body;
/** The line of a step, by its date and its title. */
const stepLine = (name: string) => screen.getByRole('button', { name });
const squares = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('[data-level]')];

describe('Timeline', () => {
  // the timeline reads the clock for its ongoing events: a fixed day keeps the tests away from a month change
  beforeEach(() => {
    vi.useFakeTimers({ now: DENSE_TIMELINE_NOW, toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('says in words what the squares draw: both end months count', () => {
    const { container } = render(<Timeline content={{ events: [JOB] }} />);

    expect(within(cardOf('Acme Robotics')).getByText('Feb 2012 – Mar 2013 · 1 year and 2 months')).toBeDefined();
    expect(squares(container)).toHaveLength(14);
  });

  it('puts the squares one under the other, and three smaller ones over the current month of an event that goes on', () => {
    const tops = (event: TimelineEvent) => {
      const { container, unmount } = render(<Timeline content={{ events: [event] }} />);
      const topsOf = (selector: string) =>
        [...container.querySelectorAll<HTMLElement>(selector)].map(({ style }) => style.top);
      const all = { fading: topsOf('i:not([data-level])'), months: topsOf('i[data-level]') };
      unmount();
      return all;
    };

    const threeMonths = { end: '2012-04-01T00:00:00.000Z', start: '2012-02-01T00:00:00.000Z' };
    expect(tops({ ...JOB, ...threeMonths })).toStrictEqual({ fading: [], months: ['0px', '14px', '28px'] });
    expect(tops({ ...JOB, end: undefined, ongoing: true, start: '2024-10-01T00:00:00.000Z' })).toStrictEqual({
      fading: ['31px', '18px', '5px'],
      months: ['42px', '56px'],
    });
  });

  it('keeps no room for the smaller squares when an event ends after the current month', () => {
    const later = { ...JOB, end: '2025-03-01T00:00:00.000Z', id: 'later', start: '2024-09-01T00:00:00.000Z' };
    const goesOn = { ...JOB, end: undefined, ongoing: true, start: '2024-10-01T00:00:00.000Z' };
    const { container } = render(<Timeline content={{ events: [later, goesOn] }} />);

    expect(squares(container)[0]?.style.top).toBe('0px');
    expect(container.querySelectorAll('i:not([data-level])')).toHaveLength(0);
  });

  it('says it in the language of the page', async () => {
    await act(() => i18n.changeLanguage('fr'));
    const oneYear = { ...JOB, end: '2013-01-01T00:00:00.000Z', start: '2012-01-01T00:00:00.000Z' };
    const { container } = render(<Timeline content={{ events: [oneYear] }} />);

    expect(within(cardOf('Acme Robotics')).getByText('janv. 2012 – janv. 2013 · 1 an et 1 mois')).toBeDefined();
    expect(squares(container)).toHaveLength(13);
  });

  it('puts the years beside the squares, and a sign where the API asks to skip some months', () => {
    const events = [JOB, { ...JOB, end: '2011-11-01T00:00:00.000Z', id: 'before', start: '2011-06-01T00:00:00.000Z' }];
    const drawing = (params?: { skipMinLength: number }) => {
      const { container, unmount } = render(<Timeline content={{ events, params }} />);
      const text = container.querySelector('svg')?.parentElement?.textContent;
      unmount();
      return text;
    };

    // December 2011 and January 2012 have no event
    expect(drawing()).toBe('201320122011');
    expect(drawing({ skipMinLength: 2 })).toBe('201320122011⋮');
  });

  it('shows the short version of the text when there is one, and the skills', () => {
    const skills = ['Welding', 'Screws'].map((name) => ({ id: name, name }));
    render(<Timeline content={{ events: [{ ...JOB, skills, summarizedText: 'Robots.' }] }} />);
    const card = within(cardOf('Acme Robotics'));

    expect(card.getByText('Robots.')).toBeDefined();
    expect(card.queryByText(/Built/)).toBeNull();
    expect(card.getByText('Welding · Screws')).toBeDefined();
  });

  it('is a named list of cards, whose drawing a screen reader ignores', () => {
    const { container } = render(<Timeline content={{ events: DENSE_TIMELINE }} />);

    const region = screen.getByRole('region', { name: 'Career, most recent first' });
    expect(within(region).getAllByRole('listitem').length).toBeGreaterThan(10);
    expect(container.querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getByText('1 cell = 1 month').closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('dates an ongoing event from its start, and says that it goes on', () => {
    render(<Timeline content={TIMELINE_MESSAGE.content} />);
    expect(within(cardOf('Mission Globex')).getByText('ongoing, since June 2024')).toBeDefined();
  });

  it('says which event runs in parallel, except on a phone, which has no room for it', () => {
    const events = [JOB, { ...JOB, end: '2012-07-01T00:00:00.000Z', id: 'side', title: 'Side project' }];
    render(<Timeline content={{ events }} />);
    const text = 'Feb – Jul 2012\u00A0· 6\u00A0months\u00A0· in\u00A0parallel'; // three pieces, each on one line
    expect(within(cardOf('Side project')).getByText(text, { normalizer: String })).toBeDefined();
    expect(within(cardOf('Acme Robotics')).queryByText(/in parallel/)).toBeNull();

    matchQueries(MEDIA.phone);
    expect(within(cardOf('Side project')).getByText('Feb – Jul 2012 · 6 months')).toBeDefined();
  });

  it('says in words that a period was studies', () => {
    render(<Timeline content={{ events: [{ ...JOB, kind: 'study' }] }} />);
    expect(within(cardOf('Acme Robotics')).getByText(/· studies$/)).toBeDefined();
  });

  it('gives each short step one line, its date and its title, which opens its own detail', () => {
    const steps = [1, 3, 6].map((month) => ({
      ...JOB,
      end: undefined,
      id: String(month),
      kind: 'study' as const,
      start: `2011-0${month}-01T00:00:00.000Z`,
      text: `The text of step ${month}.`,
      title: `Step ${month}`,
    }));
    render(<Timeline content={{ events: steps }} />);
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toStrictEqual([
      'Jun 2011 Step 6',
      'Mar 2011 Step 3',
      'Jan 2011 Step 1',
    ]);

    fireEvent.click(stepLine('Mar 2011 Step 3'));

    const dialog = within(screen.getByRole('dialog', { name: 'Step 3' }));
    expect(dialog.getByText('March 2011 · studies')).toBeDefined();
    expect(dialog.getByText('The text of step 3.')).toBeDefined();
    expect(dialog.queryByText('The text of step 6.')).toBeNull();
  });

  it('opens the site and the captures, which the card leaves out', () => {
    const hasMore = (event: Partial<TimelineEvent>) => {
      const { unmount } = render(<Timeline content={{ events: [{ ...JOB, ...event }] }} />);
      const isThere = screen.queryByRole('button', { name: 'Read more: Acme Robotics' }) !== null;
      unmount();
      return isThere;
    };

    expect(hasMore({})).toBe(false);
    expect(hasMore({ captures: ['/capture.png'] })).toBe(true);
    expect(hasMore({ projectLink: 'https://www.acme.test/robots' })).toBe(true);
  });
});

describe('the shades of the squares', () => {
  const date = (month: string) => `${month}-01T00:00:00.000Z`;
  /** `nbEvents` events in January 2012, one of them until February. */
  const together = (nbEvents: number) =>
    Array.from({ length: nbEvents }, (_, index) => ({
      ...JOB,
      end: date(index === 0 ? '2012-02' : '2012-01'),
      id: String(index),
      start: date('2012-01'),
    }));
  const levels = (container: HTMLElement) => squares(container).map((square) => square.dataset['level']);
  const legend = () =>
    [...(screen.getByText('1 cell = 1 month').parentElement?.children ?? [])].map((entry) => entry.textContent);

  it('say how many events a month holds, and the legend explains only those of the page', () => {
    const { container } = render(<Timeline content={{ events: together(2) }} />);
    expect(levels(container)).toStrictEqual(['1', '2']);
    expect(legend()).toStrictEqual(['1 cell = 1 month', '1', '2 activities in the month']);
  });

  it('are explained without "or more" when the busiest month holds exactly three', () => {
    render(<Timeline content={{ events: together(3) }} />);
    expect(legend()).toStrictEqual(['1 cell = 1 month', '1', '3 activities in the month']);
  });

  it('are the same from three events, and the legend says it', () => {
    const { container } = render(<Timeline content={{ events: together(4) }} />);
    expect(levels(container)).toStrictEqual(['1', '3']);
    expect(legend()).toStrictEqual(['1 cell = 1 month', '1', '3 or more activities in the month']);
  });

  it('leave the current month out of what the legend counts', () => {
    vi.useFakeTimers({ now: new Date(2012, 0, 15), toFake: ['Date'] });
    const goesOn = { ...JOB, end: undefined, id: 'goes on', ongoing: true, start: date('2011-12') };
    const thisMonth = [1, 2, 3].map((id) => ({ ...JOB, end: undefined, id: String(id), start: date('2012-01') }));
    const { container } = render(<Timeline content={{ events: [goesOn, ...thisMonth] }} />);
    vi.useRealTimers();
    expect(levels(container)).toStrictEqual(['now', '1']);
    expect(legend()).toStrictEqual(['1 cell = 1 month', '1 activity in the month', 'this month']);
  });

  it('tell the current month of an event that goes on', () => {
    vi.useFakeTimers({ now: new Date(2012, 1, 15), toFake: ['Date'] });
    const { container } = render(
      <Timeline content={{ events: [{ ...JOB, end: undefined, ongoing: true, start: date('2012-01') }] }} />,
    );
    vi.useRealTimers();
    expect(levels(container)).toStrictEqual(['now', '1']);
    expect(legend()).toStrictEqual(['1 cell = 1 month', '1 activity in the month', 'this month']);
  });
});
