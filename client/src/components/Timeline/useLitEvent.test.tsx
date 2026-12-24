/** What stands out while the visitor is on a card or on the line of a step. */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import Timeline from './index.tsx';

const JOB: TimelineEvent = {
  end: '2013-03-01T00:00:00.000Z',
  id: 'job',
  start: '2012-02-01T00:00:00.000Z',
  text: 'Built robots.',
  timelinePosition: 1,
  title: 'Acme Robotics',
};

const cardOf = (title: string) => screen.getByRole('heading', { name: title }).closest('li') ?? document.body;
const squares = (container: HTMLElement) => [...container.querySelectorAll('[data-level]')];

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
      fadedBrackets: () =>
        [...container.querySelectorAll('path')].map((bracket) => getComputedStyle(bracket).opacity !== '1'),
      nbFaded: () => squares(container).filter((square) => getComputedStyle(square).opacity !== '1').length,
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

  it('fade with their bracket', () => {
    const { card, fadedBrackets } = renderTwoCards();
    expect(fadedBrackets()).toStrictEqual([false, false]);

    fireEvent.pointerOver(card, { pointerType: 'mouse' });
    expect(fadedBrackets()).toStrictEqual([true, false]);
  });

  it('fade with the smaller ones over the current month', () => {
    const goesOn = { ...JOB, end: undefined, id: 'goes on', ongoing: true };
    const { container } = render(<Timeline content={{ events: [goesOn, { ...JOB, id: 'other', title: 'Other' }] }} />);
    const fading = () => [...container.querySelectorAll('i:not([data-level])')].map((i) => getComputedStyle(i).opacity);
    expect(fading()).toStrictEqual(['1', '1', '1']);

    fireEvent.pointerOver(cardOf('Other'), { pointerType: 'mouse' });
    expect(fading()).toStrictEqual(['0.3', '0.3', '0.3']);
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

  it('fade around the month of one step, and not of its whole list', () => {
    const steps = ['2011-01', '2011-03'].map((month) => ({
      ...JOB,
      end: undefined,
      id: month,
      start: `${month}-01T00:00:00.000Z`,
      title: month,
    }));
    const { container } = render(<Timeline content={{ events: steps }} />);
    fireEvent.pointerOver(screen.getByRole('button', { name: 'Mar 2011 2011-03' }), { pointerType: 'mouse' });
    expect(squares(container).map((square) => getComputedStyle(square).opacity)).toStrictEqual(['1', '0.3', '0.3']);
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
