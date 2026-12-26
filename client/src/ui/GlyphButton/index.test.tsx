import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import GlyphButton from '.';

describe('GlyphButton', () => {
  it('should be named after what it does, not after its icon', () => {
    render(<GlyphButton glyph="close" label="Close" />);

    expect(screen.getByRole('button', { name: 'Close' }).textContent).toBe('×');
  });

  it('should not submit its form when it has no type', () => {
    render(<GlyphButton glyph="menu" label="Menu" />);

    expect(screen.getByRole<HTMLButtonElement>('button').type).toBe('button');
  });

  it('should submit its form when its type says so', () => {
    render(<GlyphButton glyph="send" label="Send" type="submit" />);

    expect(screen.getByRole<HTMLButtonElement>('button').type).toBe('submit');
  });
});
