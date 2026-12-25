import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import LongWait from './LongWait';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('LongWait', () => {
  it.each([
    { ms: 999, said: '' },
    { ms: 1000, said: 'One moment.' },
  ])('should say "$said" when the visitor has waited $ms ms', ({ ms, said }) => {
    const { container } = render(<LongWait />);

    act(() => {
      vi.advanceTimersByTime(ms);
    });

    expect(container.textContent).toBe(said);
  });
});
