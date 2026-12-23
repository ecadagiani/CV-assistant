/** A text of the LLM while it is being written: each piece gives the whole text so far. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Markdown from './index.tsx';

/** The element that a cell ends, and its text. */
function lastLineOf(text: string) {
  const { container } = render(<Markdown isBeingWritten text={text} />);
  return [...container.querySelectorAll('[data-last-line]')].map(
    (line) => `${line.tagName} ${line.textContent.trim()}`,
  );
}

describe('a text that is being written', () => {
  it.each([
    ['Alex sails. Alex', 'P Alex sails. Alex'],
    ['Alex **sails**', 'P Alex sails'],
    ['# Harb', 'H3 Harb'],
    ['Boats:\n\n- red\n- blu', 'LI blu'],
    ['1. Boats\n   - red', 'LI red'],
    ['- red\n\n- blue\n\n  and gre', 'P and gre'],
    ['> The fog', 'P The fog'],
    ['Run `npm te`', 'P Run npm te'],
    ['```\nconst boat', 'CODE const boat'],
    ['The boats.\n\n---', 'HR '],
  ])('ends its last line with a cell: %j', (text, expected) => {
    expect(lastLineOf(text)).toStrictEqual([expected]);
  });

  it('ends lines of code after their last word, not on a line of its own', () => {
    render(<Markdown isBeingWritten text={'```\nconst boat;\nsail(boat);\n```'} />);

    expect(screen.getByText(/const boat/).textContent).toBe('const boat;\nsail(boat);');
  });

  it('changes only the words of a line when the next one comes: Safari scrolls if one of its nodes leaves', () => {
    const { rerender } = render(<Markdown isBeingWritten text="The harbor" />);
    const line = screen.getByText('The harbor');
    const words = line.firstChild;

    rerender(<Markdown isBeingWritten text={'The harbor is open.\n\nThe boats'} />);

    expect(line.childNodes).toHaveLength(1);
    expect(line.firstChild).toBe(words);
    expect(line.textContent).toBe('The harbor is open.');
  });

  it('loses the cell with its last piece, and keeps its elements', () => {
    const { container, rerender } = render(<Markdown isBeingWritten text={'Alex **sails**.\n\n- red'} />);
    const elements = [screen.getByText('sails'), screen.getByRole('list'), screen.getByRole('listitem')];

    rerender(<Markdown isBeingWritten text={'Alex **sails**.\n\n- red\n- blue\n\nThe'} />);
    rerender(<Markdown text={'Alex **sails**.\n\n- red\n- blue\n\nThe end.'} />);

    expect(elements.every((element) => element.isConnected)).toBe(true);
    expect(container.querySelector('[data-last-line]')).toBeNull();
    expect(container.textContent).toBe('Alex sails.\n\nred\nblue\n\nThe end.');
  });
});
