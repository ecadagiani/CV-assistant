import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Legend from './Legend';

describe('Legend', () => {
  it('should explain the shades that are on the page, and no other', () => {
    render(<Legend hasMore={false} levels={new Set([1, 2])} />);

    const entries = screen.getAllByText(/./).map(({ textContent }) => textContent);

    expect(entries).toStrictEqual(['1 cell = 1 month', '1', '2 activities in the month']);
  });

  it('should say "or more" when a month holds more events than the darkest shade says', () => {
    render(<Legend hasMore levels={new Set([0, 3])} />);

    const entries = screen.getAllByText(/./).map(({ textContent }) => textContent);

    expect(entries).toStrictEqual(['1 cell = 1 month', '0', '3 or more activities in the month']);
  });

  it('should explain the color of the current month when an event is ongoing', () => {
    render(<Legend hasMore={false} levels={new Set([1, 'now'])} />);

    const entries = screen.getAllByText(/./).map(({ textContent }) => textContent);

    expect(entries).toStrictEqual(['1 cell = 1 month', '1 activity in the month', 'this month']);
  });

  it('should be hidden from a screen reader, as the squares are', () => {
    const { container } = render(<Legend hasMore={false} levels={new Set([1])} />);

    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });
});
