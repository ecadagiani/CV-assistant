/** The drawing is hidden from a screen reader: its squares are found by their attribute. */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import i18n from 'src/i18n';
import { MEDIA } from 'src/styles/breakpoints';

import Timeline from '.';
import { matchQueries } from '../../../test/helpers/matchMedia';

const JOB: TimelineEvent = {
  end: '2013-03-01T00:00:00.000Z',
  id: 'job',
  start: '2012-02-01T00:00:00.000Z',
  text: 'Built robots.',
  title: 'Acme Robotics',
};
/** Of the last months of the job. */
const SIDE_PROJECT: TimelineEvent = { ...JOB, id: 'side', start: '2013-01-01T00:00:00.000Z', title: 'Side project' };
const MISSION: TimelineEvent = {
  id: 'mission',
  ongoing: true,
  start: '2024-06-01T00:00:00.000Z',
  text: 'Still robots.',
  title: 'Globex mission',
};
const AWARD: TimelineEvent = { id: 'award', start: '2011-06-01T00:00:00.000Z', text: 'First prize.', title: 'Award' };

describe('Timeline', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2024, 10, 9), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should say in words when an event took place, and how long it lasted', () => {
    render(<Timeline content={{ events: [JOB] }} />);

    expect(screen.getByText('Feb 2012 – Mar 2013 · 1 year and 2 months')).toBeDefined();
  });

  it('should write the dates in the language of the page', async () => {
    await act(() => i18n.changeLanguage('fr'));

    render(<Timeline content={{ events: [JOB] }} />);

    expect(screen.getByText('févr. 2012 – mars 2013 · 1 an et 2 mois')).toBeDefined();
  });

  it('should say since when an event goes on', () => {
    render(<Timeline content={{ events: [MISSION] }} />);

    expect(screen.getByText('ongoing, since June 2024')).toBeDefined();
  });

  it('should say that an event runs in parallel when a longer one covers its months', () => {
    render(<Timeline content={{ events: [JOB, SIDE_PROJECT] }} />);

    expect(screen.getByText('Jan – Mar 2013 · 3 months · in parallel')).toBeDefined();
  });

  it('should leave "in parallel" out when the page is on a phone, which has no room for it', () => {
    matchQueries(MEDIA.phone);

    render(<Timeline content={{ events: [JOB, SIDE_PROJECT] }} />);

    expect(screen.getByText('Jan – Mar 2013 · 3 months')).toBeDefined();
  });

  it('should stack one square per month, 14 px apart, when an event runs from February to April', () => {
    const { container } = render(<Timeline content={{ events: [{ ...JOB, end: '2012-04-01T00:00:00.000Z' }] }} />);

    const months = [...container.querySelectorAll<HTMLElement>('[data-level]')];
    expect(months.map(({ style }) => style.top)).toStrictEqual(['0px', '14px', '28px']);
  });

  it('should say "or more" in the legend when four events share a month', () => {
    const events = [AWARD, { ...AWARD, id: 'second' }, { ...AWARD, id: 'third' }, { ...AWARD, id: 'fourth' }];

    render(<Timeline content={{ events }} />);

    expect(screen.getByText('3 or more activities in the month')).toBeDefined();
  });

  it('should leave room above the current month when an event is ongoing', () => {
    const mission = { ...MISSION, start: '2024-10-01T00:00:00.000Z' };

    const { container } = render(<Timeline content={{ events: [mission] }} />);

    const months = [...container.querySelectorAll<HTMLElement>('[data-level]')];
    expect(months.map(({ style }) => style.top)).toStrictEqual(['42px', '56px']);
  });

  it('should thin out three squares above the current month when an event is ongoing', () => {
    const { container } = render(<Timeline content={{ events: [MISSION] }} />);

    const thinningSquares = [...container.querySelectorAll<HTMLElement>('i:not([data-level])')];
    expect(thinningSquares.map(({ style }) => style.top)).toStrictEqual(['31px', '18px', '5px']);
  });

  it('should write the years, and ⋮ for the time that the API asks to skip', () => {
    const earlier = { ...JOB, end: '2011-11-01T00:00:00.000Z', id: 'earlier', start: '2011-06-01T00:00:00.000Z' };

    const { container } = render(<Timeline content={{ events: [JOB, earlier], params: { skipMinLength: 2 } }} />);

    // December 2011 and January 2012 have no event
    expect(container.querySelector('svg')?.parentElement?.textContent).toBe('201320122011⋮');
  });

  it('should hide the drawing from a screen reader', () => {
    const { container } = render(<Timeline content={{ events: [JOB] }} />);

    expect(container.querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('should leave the site and the screenshots of an event to its dialog', () => {
    render(<Timeline content={{ events: [{ ...JOB, captures: ['/robot.png'], projectLink: 'https://acme.test' }] }} />);

    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getAllByRole('button').map(({ textContent }) => textContent)).toStrictEqual(['Read more']);
  });

  it('should give a short step one line, its date then its title', () => {
    render(<Timeline content={{ events: [JOB, AWARD] }} />);

    expect(screen.getByRole('button').textContent).toBe('Jun 2011 Award');
  });

  it('should open the text of a step when its line is pressed', () => {
    render(<Timeline content={{ events: [JOB, AWARD] }} />);

    fireEvent.click(screen.getByRole('button', { name: 'Jun 2011 Award' }));

    expect(within(screen.getByRole('dialog', { name: 'Award' })).getByText('First prize.')).toBeDefined();
  });
});
