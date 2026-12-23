/** The tables of a text, and the box that scrolls them, which lines of code have too. */
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { resize, stubResizeObserver } from '../../../test/helpers/resizeObserver.ts';
import Markdown from './index.tsx';
import PlainMarkdown from './PlainMarkdown.tsx';

const BOATS = `| Boat | Sails | Length |
| :--- | :---: | ---: |
| **Red** boat | two *white* | 12 m |
| \`blue\` | | |`;

const cellsOf = ({ cells }: HTMLTableRowElement) => [...cells].map(({ textContent }) => textContent);

describe('the tables of a text', () => {
  it('have a header, and a cell for each column, whose text keeps its layout', () => {
    render(<Markdown text={`The boats:\n${BOATS}\n\nThe end.`} />);

    const rows = within(screen.getByRole('table')).getAllByRole<HTMLTableRowElement>('row');
    expect(rows.map(cellsOf)).toStrictEqual([
      ['Boat', 'Sails', 'Length'],
      ['Red boat', 'two white', '12 m'],
      ['blue', '', ''],
    ]);
    expect(screen.getAllByRole('columnheader')).toHaveLength(3);
    expect(screen.getByText('Red').tagName).toBe('STRONG');
    expect(screen.getByText('The boats:').tagName).toBe('P');
    expect(screen.getByText('The end.').tagName).toBe('P');
  });

  it('keep the side that the source gives to a column', () => {
    render(<Markdown text={BOATS} />);
    const sides = ['Boat', 'Sails', 'Length', '12 m'].map((text) => screen.getByText(text).style.textAlign);
    expect(sides).toStrictEqual(['left', 'center', 'right', 'right']);
  });

  it('leave the bars of a text that is not a table', () => {
    render(<Markdown text={'red | blue\n\n| red |'} />);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('| red |')).toBeDefined();
  });

  it('give each word apart from the one of the next cell to a screen reader', () => {
    const { container } = render(<PlainMarkdown text={BOATS} />);
    expect(container.querySelector('*')).toBeNull();
    expect(container.textContent.trim().split(/\n+/)).toStrictEqual([
      'Boat',
      'Sails',
      'Length',
      'Red boat',
      'two white',
      '12 m',
      'blue',
    ]);
  });
});

describe.each([
  ['Table', BOATS],
  ['Code', '```\nconst boat = "red";\n```'],
])('the box of a content that can be wider than the text: %s', (name, text) => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('has a name and the focus of the keyboard while there is something to scroll to', () => {
    stubResizeObserver();
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
    const scrollWidth = vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(400);
    render(<Markdown text={text} />);
    resize({});
    expect(screen.queryByRole('group')).toBeNull();

    scrollWidth.mockReturnValue(480);
    resize({});
    expect(screen.getByRole('group', { name }).tabIndex).toBe(0);
  });
});
