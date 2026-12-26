/** What fades while the visitor is on an event. The browser tests play the mouse and the finger. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Timeline from '.';

const AWARD = { id: 'award', start: '2012-03-01T00:00:00.000Z', text: '', title: 'Award' };
const JOB = { id: 'job', ongoing: true, start: '2013-05-01T00:00:00.000Z', text: '', title: 'Job' };
const TALK = { id: 'talk', start: '2012-01-01T00:00:00.000Z', text: '', title: 'Talk' };

describe('useHighlightedEvent', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2013, 4, 20), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should make the months of an event stand out when the keyboard is on its line', () => {
    const { container } = render(<Timeline content={{ events: [AWARD, TALK] }} />);

    act(() => {
      screen.getByRole('button', { name: 'Mar 2012 Award' }).focus();
    });

    const opacities = [...container.querySelectorAll('[data-level]')].map((month) => getComputedStyle(month).opacity);
    expect(opacities).toStrictEqual(['1', '0.3', '0.3']);
  });

  it('should no longer fade anything when the keyboard leaves the line', () => {
    const { container } = render(<Timeline content={{ events: [AWARD, TALK] }} />);
    const line = screen.getByRole('button', { name: 'Mar 2012 Award' });
    act(() => {
      line.focus();
    });

    act(() => {
      line.blur();
    });

    const opacities = [...container.querySelectorAll('[data-level]')].map((month) => getComputedStyle(month).opacity);
    expect(opacities).toStrictEqual(['1', '1', '1']);
  });

  it('should follow the mouse rather than the keyboard when they are on two events', () => {
    const { container } = render(<Timeline content={{ events: [AWARD, TALK] }} />);
    act(() => {
      screen.getByRole('button', { name: 'Mar 2012 Award' }).focus();
    });

    fireEvent.pointerOver(screen.getByRole('button', { name: 'Jan 2012 Talk' }), { pointerType: 'mouse' });

    const opacities = [...container.querySelectorAll('[data-level]')].map((month) => getComputedStyle(month).opacity);
    expect(opacities).toStrictEqual(['0.3', '0.3', '1']);
  });

  it('should fade nothing when a finger is on a line', () => {
    const { container } = render(<Timeline content={{ events: [AWARD, TALK] }} />);

    fireEvent.pointerOver(screen.getByRole('button', { name: 'Mar 2012 Award' }), { pointerType: 'touch' });

    const opacities = [...container.querySelectorAll('[data-level]')].map((month) => getComputedStyle(month).opacity);
    expect(opacities).toStrictEqual(['1', '1', '1']);
  });

  it('should still make the months of the event stand out when the keyboard opens its dialog', () => {
    const { container } = render(<Timeline content={{ events: [AWARD, TALK] }} />);
    act(() => {
      screen.getByRole('button', { name: 'Mar 2012 Award' }).focus();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Mar 2012 Award' }));

    const opacities = [...container.querySelectorAll('[data-level]')].map((month) => getComputedStyle(month).opacity);
    expect(opacities).toStrictEqual(['1', '0.3', '0.3']);
  });

  it('should fade the brackets of the other events when the mouse is on an event', () => {
    const { container } = render(<Timeline content={{ events: [AWARD, JOB] }} />);

    fireEvent.pointerOver(screen.getByRole('button', { name: 'Mar 2012 Award' }), { pointerType: 'mouse' });

    const opacities = [...container.querySelectorAll('path')].map((bracket) => getComputedStyle(bracket).opacity);
    expect(opacities).toStrictEqual(['0.3', '1']);
  });

  it('should fade the small squares above the current month when the mouse is on another event', () => {
    const { container } = render(<Timeline content={{ events: [AWARD, JOB] }} />);

    fireEvent.pointerOver(screen.getByRole('button', { name: 'Mar 2012 Award' }), { pointerType: 'mouse' });

    const opacities = [...container.querySelectorAll('i:not([data-level])')].map(
      (square) => getComputedStyle(square).opacity,
    );
    expect(opacities).toStrictEqual(['0.3', '0.3', '0.3']);
  });
});
