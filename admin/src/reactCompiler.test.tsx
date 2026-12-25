import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

const double = vi.fn((value: number) => value * 2);

function DoubledItems({ items }: { items: number[] }) {
  const [clickCount, setClickCount] = useState(0);
  return (
    <button
      onClick={() => {
        setClickCount(clickCount + 1);
      }}
      type="button"
    >
      {items.map(double).join(', ')} - {clickCount}
    </button>
  );
}

// checks the build: without React Compiler, each render computes everything again
it('should not compute the items again when only the count of the clicks changes', () => {
  render(<DoubledItems items={[1, 2, 3]} />);

  fireEvent.click(screen.getByRole('button'));

  expect(screen.getByRole('button').textContent).toBe('2, 4, 6 - 1');
  expect(double).toHaveBeenCalledTimes(3);
});
