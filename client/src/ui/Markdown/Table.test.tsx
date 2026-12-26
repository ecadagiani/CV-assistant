/** The browser tests scroll the box of a table that does not fit: e2e/answerTable.spec.ts. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Markdown from '.';

describe('Table', () => {
  it('should have a header, and a cell in each column even when it is empty', () => {
    render(<Markdown text={'| Boat | Sails |\n|---|---|\n| **Red** boat | two |\n| blue | |'} />);

    const rows = screen.getAllByRole<HTMLTableRowElement>('row');
    expect(rows.map(({ cells }) => [...cells].map(({ textContent }) => textContent))).toStrictEqual([
      ['Boat', 'Sails'],
      ['Red boat', 'two'],
      ['blue', ''],
    ]);
  });

  it('should align a column as its author chose', () => {
    render(<Markdown text={'| Boat | Length |\n|---|---:|\n| red | 12 m |'} />);

    expect(screen.getByRole('cell', { name: '12 m' }).style.textAlign).toBe('right');
  });
});
