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
const squares = (container: HTMLElement) => [...container.querySelectorAll('rect')];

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
    const skills = ['Welding', 'Screws'].map((name) => ({ icon: '', id: name, name }));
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
    expect(screen.getByText('studies').closest('[aria-hidden="true"]')).not.toBeNull();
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

  it('gives a step of one month its date and its title, which opens the rest', () => {
    render(<Timeline content={{ events: [{ ...JOB, end: undefined }] }} />);
    const card = cardOf('Acme Robotics');
    expect(card.textContent).toBe('February 2012Acme Robotics');

    fireEvent.click(within(card).getByRole('button', { name: 'Acme Robotics' }));

    expect(within(screen.getByRole('dialog', { name: 'Acme Robotics' })).getByText('robots')).toBeDefined();
  });

  it('gathers four close steps in one card, whose detail gives each of them whole', () => {
    const steps = [1, 4, 6, 8].map((month) => ({
      ...JOB,
      end: undefined,
      id: String(month),
      start: `2011-0${month}-01T00:00:00.000Z`,
      text: `The text of step ${month}.`,
      title: `Step ${month}`,
    }));
    const { container } = render(<Timeline content={{ events: steps }} />);

    const card = cardOf('4 short steps');
    expect(within(card).getByText('Jan – Aug 2011')).toBeDefined();
    expect(card.textContent).toContain('Step 8\u00A0· Step 6\u00A0· Step 4\u00A0· Step 1');
    expect(squares(container)).toHaveLength(4);

    fireEvent.click(within(card).getByRole('button', { name: 'Read more: 4 short steps' }));
    const dialog = screen.getByRole('dialog', { name: '4 short steps' });
    for (const month of [1, 4, 6, 8]) {
      expect(within(dialog).getByRole('heading', { name: `Step ${month}` })).toBeDefined();
      expect(within(dialog).getByText(`The text of step ${month}.`)).toBeDefined();
    }
    expect(within(dialog).getByText('April 2011')).toBeDefined();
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

describe('the squares of the other cards', () => {
  /** Two events, each with a detail: 14 squares for the first one, 6 for the other one. */
  function renderTwoCards() {
    const job = { ...JOB, captures: ['/a.png'] };
    const other = { ...job, end: '2010-08-01T00:00:00.000Z', id: 'other', start: '2010-03-01T00:00:00.000Z' };
    const { container } = render(<Timeline content={{ events: [job, { ...other, title: 'Other' }] }} />);
    const card = cardOf('Other');
    return {
      button: within(card).getByRole('button'),
      card,
      nbFaded: () =>
        squares(container).filter((square) => {
          const group = square.closest('g');
          return group && getComputedStyle(group).getPropertyValue('--faded') !== '1';
        }).length,
    };
  }

  it('fade while a mouse is over a card, and not under a finger', () => {
    const { card, nbFaded } = renderTwoCards();
    expect(nbFaded()).toBe(0);

    fireEvent.pointerOver(card, { pointerType: 'mouse' });
    expect(nbFaded()).toBe(14);
    fireEvent.pointerLeave(card);
    expect(nbFaded()).toBe(0);

    fireEvent.pointerOver(card, { pointerType: 'touch' });
    expect(nbFaded()).toBe(0);
  });

  it('fade while a card holds the focus, unless a mouse is over another one', () => {
    const { button, nbFaded } = renderTwoCards();
    act(() => {
      button.focus();
    });
    expect(nbFaded()).toBe(14);

    fireEvent.pointerOver(cardOf('Acme Robotics'), { pointerType: 'mouse' });
    expect(nbFaded()).toBe(6);
    fireEvent.pointerLeave(cardOf('Acme Robotics'));
    expect(nbFaded()).toBe(14);

    act(() => {
      button.blur();
    });
    expect(nbFaded()).toBe(0);
  });

  it('stay faded behind the detail that the keyboard opens', () => {
    const { button, nbFaded } = renderTwoCards();
    act(() => {
      button.focus();
    });
    fireEvent.click(button);

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));
    expect(nbFaded()).toBe(14);
  });

  it('never fade for a finger that opens a detail and closes it', () => {
    const { button, nbFaded } = renderTwoCards();
    // as in Safari: the focus that a finger gives to the button is not visible, the one that the dialog gives back is
    const matches = vi.spyOn(button, 'matches').mockReturnValue(false);
    fireEvent.click(button);
    matches.mockRestore();
    const close = screen.getByRole('button', { name: 'Close' });
    expect(document.activeElement).toBe(close);
    expect(nbFaded()).toBe(0);

    // the detail is not the card, even under a mouse
    fireEvent.pointerOver(close, { pointerType: 'mouse' });
    expect(nbFaded()).toBe(0);

    act(() => {
      button.focus();
    });
    expect(nbFaded()).toBe(0);
  });
});
