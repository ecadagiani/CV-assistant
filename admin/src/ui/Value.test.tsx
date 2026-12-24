import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Theme from './Theme';
import Value from './Value';

describe('Value', () => {
  it.each([
    [undefined, '—'],
    [null, '—'],
    ['', '—'],
    [[], '—'],
    [true, 'Yes'],
    [false, 'No'],
    [12, '12'],
    ['a text', 'a text'],
    [{ topK: 4 }, '{\n  "topK": 4\n}'],
    [['a'], '[\n  "a"\n]'],
  ])('should show %j as %j', (value, text) => {
    render(
      <Theme>
        <p>
          <Value value={value} />
        </p>
      </Theme>,
    );

    expect(screen.getByRole('paragraph').textContent).toBe(text);
  });

  it('should show an element as it is', () => {
    render(
      <Theme>
        <Value value={<a href="#/bans">Bans</a>} />
      </Theme>,
    );

    expect(screen.getByRole('link', { name: 'Bans' })).toBeDefined();
  });
});
