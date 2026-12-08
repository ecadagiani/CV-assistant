import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

const double = vi.fn((value: number) => value * 2);

/**
 * Renders the doubled items and a counter, and computes the doubled items in render.
 */
function Probe({ items }: { items: number[] }) {
  const [count, setCount] = useState(0);
  const doubled = items.map(double);
  return (
    <button
      onClick={() => {
        setCount(count + 1);
      }}
      type="button"
    >
      {doubled.length}-{count}
    </button>
  );
}

// Proves that React Compiler runs in this pipeline: a render caused by the click reuses the memoized items.map
it('memoizes render computations with React Compiler', () => {
  const items = [1, 2, 3];
  render(<Probe items={items} />);
  fireEvent.click(screen.getByRole('button'));

  expect(screen.getByRole('button').textContent).toBe('3-1');
  expect(double).toHaveBeenCalledTimes(items.length);
});
