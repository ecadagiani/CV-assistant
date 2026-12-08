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
const countBalls = (container: HTMLElement) => container.firstElementChild?.firstElementChild?.childElementCount;

describe('LavaLamp2D', () => {
  it('renders as many balls as it gets, when the list shrinks and grows again', () => {
    const { container, rerender } = render(<LavaLamp2D balls={[{ size: 10 }, { size: 20 }, { size: 30 }]} />);
    act(() => {
      vi.advanceTimersByTime(50); // the balls move
    });
    expect(countBalls(container)).toBe(3);

    rerender(<LavaLamp2D balls={[{ size: 10 }]} />);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(countBalls(container)).toBe(1);

    rerender(<LavaLamp2D balls={[{ size: 10 }, { size: 20 }]} />);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(countBalls(container)).toBe(2);
  });
});
