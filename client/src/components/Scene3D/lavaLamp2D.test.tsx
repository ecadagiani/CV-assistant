import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import LavaLamp2D from './LavaLamp2D.tsx';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

/** The blobs of the lamp: the children of its goo container, the first child of the lamp. */
const getBlobs = (container: HTMLElement) =>
  [...(container.firstElementChild?.firstElementChild?.children ?? [])] as HTMLElement[];
const countBalls = (container: HTMLElement) => getBlobs(container).length;

describe('LavaLamp2D', () => {
  it('renders as many balls as it gets, and a ball added again starts with no position', () => {
    const { container, rerender } = render(<LavaLamp2D balls={[{ size: 10 }, { size: 20 }, { size: 30 }]} />);
    act(() => {
      vi.advanceTimersByTime(50); // the balls move
    });
    expect(countBalls(container)).toBe(3);
    // the balls spawn at the center
    expect(getBlobs(container)[1]?.style.left).not.toBe('0%');

    rerender(<LavaLamp2D balls={[{ size: 10 }]} />);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(countBalls(container)).toBe(1);

    rerender(<LavaLamp2D balls={[{ size: 10 }, { size: 20 }]} />);
    // the coordinate of the removed ball was dropped: the ball added again has none until its first move
    expect(countBalls(container)).toBe(2);
    expect(getBlobs(container)[1]?.style.left).toBe('0%');
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(countBalls(container)).toBe(2);
  });
});
