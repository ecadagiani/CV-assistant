import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import PlainMarkdown from './PlainMarkdown';

describe('PlainMarkdown', () => {
  it('should show the words of a text without any element', () => {
    const { container } = render(
      <PlainMarkdown text='The **red** [boat](https://example.test), :intent-link[seen]{input="Show it"} today' />,
    );

    expect(container.innerHTML).toBe('The red boat, seen today');
  });

  it('should keep the words of two cells apart, for a screen reader', () => {
    const { container } = render(<PlainMarkdown text={'| Boat | Sails |\n|---|---|\n| red | two |'} />);

    expect(container.textContent.trim().split(/\n+/)).toStrictEqual(['Boat', 'Sails', 'red', 'two']);
  });

  it('should keep a French mark on the line of its word', () => {
    const { container } = render(<PlainMarkdown text="Des bateaux : beaux !" />);

    expect(container.textContent).toBe('Des bateaux\u00A0: beaux\u00A0!');
  });
});
