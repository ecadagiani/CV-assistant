/** The style shows a small square after the marked element, at the end of a text that the AI is writing. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Markdown from '..';

describe('rehypeLastLine', () => {
  it.each([
    { marked: 'P Alex sails. Alex', text: 'Alex sails. Alex' },
    { marked: 'P Alex sails', text: 'Alex **sails**' },
    { marked: 'H3 Harb', text: '# Harb' },
    { marked: 'LI blu', text: 'Boats:\n\n- red\n- blu' },
    { marked: 'LI red', text: '1. Boats\n   - red' },
    { marked: 'P and gre', text: '- red\n\n- blue\n\n  and gre' },
    { marked: 'P The fog', text: '> The fog' },
    { marked: 'P Run npm te', text: 'Run `npm te`' },
    { marked: 'CODE const boat', text: '```\nconst boat' },
    { marked: 'HR ', text: 'The boats.\n\n---' },
    { marked: 'TD tw', text: '| Boat | Sails |\n|---|---|\n| red | tw' },
    { marked: 'TD red', text: '| Boat | Sails |\n|---|---|\n| red' },
    { marked: 'TD two', text: '| Boat | Sails |\n|---|---|\n| red | two |\n|' },
    { marked: 'TH Sails', text: '| Boat | Sails |\n|---|---|\n|' },
  ])('should mark "$marked" alone when the text is $text', ({ marked, text }) => {
    const { container } = render(<Markdown isBeingWritten text={text} />);

    const lines = [...container.querySelectorAll('[data-last-line]')];
    expect(lines.map(({ tagName, textContent }) => `${tagName} ${textContent.trim()}`)).toStrictEqual([marked]);
  });

  it('should end a code block with its last word, not with a line break', () => {
    render(<Markdown isBeingWritten text={'```\nconst boat;\nsail(boat);\n```'} />);

    expect(screen.getByText(/const boat/).textContent).toBe('const boat;\nsail(boat);');
  });
});
